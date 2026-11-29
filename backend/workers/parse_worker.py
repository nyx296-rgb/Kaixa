# parse_worker.py
# ARQ background worker for mailbox parsing jobs
#
# Large archives are indexed in bounded chunks: each task scans at most
# PARSE_CHUNK_MESSAGES messages / PARSE_CHUNK_BYTES bytes, persists a checkpoint
# in the jobs table and enqueues the next chunk. A worker restart or a crash
# resumes from the last checkpoint instead of redoing the whole file.

import os
import sys
from urllib.parse import urlparse

from arq.connections import RedisSettings

# Ensure the backend root is on sys.path so imports resolve
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from db import queries
from parsers import eml_parser, pst_parser, msg_parser
from services import job_manager, mailbox_cache


REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")

# Chunk limits: keep each ARQ task well below the job timeout
CHUNK_MAX_MESSAGES = int(os.getenv("PARSE_CHUNK_MESSAGES", "5000"))
CHUNK_MAX_BYTES = int(os.getenv("PARSE_CHUNK_BYTES", str(1024 * 1024 * 1024)))  # 1 GB
BATCH_SIZE = int(os.getenv("PARSE_BATCH_SIZE", "500"))  # commit granularity


async def parse_mailbox_job(
    ctx: dict,
    file_path: str,
    mailbox_id: str,
    job_id: str,
    file_format: str,
    start_offset: int = 0,
    start_folder: int = 0,
    start_msg: int = 0,
):
    """
    Main parsing entry point executed by the ARQ worker.
    Processes one bounded chunk; if more work remains, the next chunk is enqueued.
    """
    job = await queries.get_job(job_id) or {}

    if job.get("status") == "cancelled":
        return

    # Preserve progress when resuming a chunk
    await queries.update_job(
        job_id,
        status="parsing",
        progress=float(job.get("progress") or 0),
        indexed_msgs=int(job.get("indexed_msgs") or 0),
    )

    try:
        if file_format in ("pst", "ost"):
            finished, indexed = await _parse_pst(
                file_path, mailbox_id, job_id, file_format, start_folder, start_msg
            )
        elif file_format == "mbox":
            finished, indexed = await _parse_mbox(file_path, mailbox_id, job_id, start_offset)
        elif file_format == "eml":
            finished, indexed = await _parse_eml(file_path, mailbox_id)
        elif file_format == "msg":
            finished, indexed = await _parse_msg(file_path, mailbox_id)
        elif file_format == "directory":
            finished, indexed = await _parse_directory(file_path, mailbox_id, job_id)
        else:
            await queries.update_job(
                job_id, status="error", progress=0,
                error_msg=f"Unsupported format: {file_format}",
            )
            return

        if not finished:
            # A continuation chunk was enqueued; keep the job in "parsing".
            return

        await queries.update_job(job_id, status="ready", progress=100, indexed_msgs=indexed)
        await mailbox_cache.set_mailbox(mailbox_id, {"status": "ready"})

    except Exception as e:
        await queries.update_job(
            job_id, status="error", progress=0,
            error_msg=str(e)[:1000],
        )
        raise


async def _parse_pst(
    file_path: str,
    mailbox_id: str,
    job_id: str,
    file_format: str,
    start_folder: int = 0,
    start_msg: int = 0,
):
    """Parse one chunk of a PST/OST via lazy generator. Returns (finished, indexed)."""
    job = await queries.get_job(job_id) or {}
    indexed = int(job.get("indexed_msgs") or 0)
    total_estimate = int(job.get("total_msgs") or 0)
    chunk_messages = 0

    generator = pst_parser.iter_pst_lazy(
        file_path, mailbox_id, batch_size=BATCH_SIZE,
        start_folder=start_folder, start_msg=start_msg,
    )
    try:
        async for emails_batch, folders_batch, errors_batch, checkpoint, done in generator:
            # Insert folders on the first chunk only (folder ids are random)
            if folders_batch:
                await queries.insert_folder_batch(folders_batch)
                if start_folder == 0:
                    total_estimate = sum(f.get("total_count", 0) for f in folders_batch)

            current_folder = None
            if emails_batch:
                await queries.insert_email_batch(emails_batch)
                indexed += len(emails_batch)
                current_folder = emails_batch[0].get("folder_path")

            for err in errors_batch:
                await queries.log_parse_error(
                    mailbox_id=err.get("mailbox_id", mailbox_id),
                    folder_path=err.get("folder_path"),
                    message_index=err.get("message_index"),
                    error_type=err.get("error_type", "unknown"),
                    error_detail=err.get("error_detail", ""),
                )

            chunk_messages += len(emails_batch)

            progress = min((indexed / max(total_estimate, 1)) * 100, 99.0)
            await queries.update_job(
                job_id, status="parsing", progress=progress,
                indexed_msgs=indexed, total_msgs=total_estimate,
                current_folder=current_folder,
            )

            current = await queries.get_job(job_id)
            if current and current.get("status") == "cancelled":
                return False, indexed

            if not done and chunk_messages >= CHUNK_MAX_MESSAGES:
                await job_manager.enqueue_parse_continuation(
                    file_path, mailbox_id, job_id, file_format,
                    start_folder=checkpoint[0], start_msg=checkpoint[1],
                )
                return False, indexed
    finally:
        await generator.aclose()

    return True, indexed


async def _parse_mbox(file_path: str, mailbox_id: str, job_id: str, start_offset: int = 0):
    """Parse one chunk of an MBOX by byte offset. Returns (finished, indexed)."""
    job = await queries.get_job(job_id) or {}
    # The persisted checkpoint is the source of truth (retries must not restart)
    offset = int(job.get("next_offset") or start_offset or 0)
    indexed = int(job.get("indexed_msgs") or 0)
    total_size = max(os.path.getsize(file_path), 1)

    folder = {
        "id": f"{mailbox_id}_inbox",
        "mailbox_id": mailbox_id,
        "name": "INBOX",
        "full_path": "INBOX",
        "parent_id": None,
        "total_count": 0,
        "unread_count": 0,
    }
    if offset == 0:
        await queries.insert_folder_batch([folder])

    chunk_messages = 0
    chunk_start = offset
    generator = eml_parser.iter_mbox_streaming(
        file_path, mailbox_id, batch_size=BATCH_SIZE, start_offset=offset
    )
    try:
        for emails_batch, errors_batch, next_offset, done in generator:
            if emails_batch:
                await queries.insert_email_batch(emails_batch)
                indexed += len(emails_batch)

            for err in errors_batch:
                await queries.log_parse_error(
                    mailbox_id=err.get("mailbox_id", mailbox_id),
                    folder_path=err.get("folder_path"),
                    message_index=err.get("message_index"),
                    error_type=err.get("error_type", "unknown"),
                    error_detail=err.get("error_detail", ""),
                )

            # Checkpoint after every batch: safe resume point, no duplicated work
            progress = min((next_offset / total_size) * 100, 99.0)
            await queries.update_job(
                job_id, status="parsing", progress=progress,
                indexed_msgs=indexed, next_offset=next_offset, bytes_done=next_offset,
                current_folder="INBOX",
            )

            chunk_messages += len(emails_batch)

            current = await queries.get_job(job_id)
            if current and current.get("status") == "cancelled":
                return False, indexed

            if not done and (
                chunk_messages >= CHUNK_MAX_MESSAGES
                or (next_offset - chunk_start) >= CHUNK_MAX_BYTES
            ):
                await job_manager.enqueue_parse_continuation(
                    file_path, mailbox_id, job_id, "mbox", next_offset=next_offset,
                )
                return False, indexed
    finally:
        generator.close()

    folder["total_count"] = indexed
    folder["unread_count"] = indexed
    await queries.insert_folder_batch([folder])

    return True, indexed


async def _parse_eml(file_path: str, mailbox_id: str):
    """Parse a single EML file."""
    await _ensure_inbox(mailbox_id, 1)
    parsed = await eml_parser.parse_single_eml(file_path, mailbox_id)
    await queries.insert_email_batch([parsed])
    return True, 1


async def _parse_msg(file_path: str, mailbox_id: str):
    """Parse a single MSG file."""
    await _ensure_inbox(mailbox_id, 1)
    parsed = msg_parser.parse_msg_file(file_path, mailbox_id)
    await queries.insert_email_batch([parsed])
    return True, 1


async def _ensure_inbox(mailbox_id: str, total: int):
    """Creates (or replaces) the default INBOX folder for single-file mailboxes."""
    await queries.insert_folder_batch([{
        "id": f"{mailbox_id}_inbox",
        "mailbox_id": mailbox_id,
        "name": "INBOX",
        "full_path": "INBOX",
        "parent_id": None,
        "total_count": total,
        "unread_count": total,
    }])


async def _parse_directory(file_path: str, mailbox_id: str, job_id: str):
    """Parse a directory containing multiple EML or MSG files."""
    import uuid

    indexed = 0
    folders_to_insert = []
    
    # Root folder
    root_folder_id = f"{mailbox_id}_root"
    folders_to_insert.append({
        "id": root_folder_id,
        "mailbox_id": mailbox_id,
        "name": "Imported Folder",
        "full_path": "Imported Folder",
        "parent_id": None,
        "total_count": 0,
        "unread_count": 0,
    })
    
    folder_map = {file_path: root_folder_id}
    folder_path_map = {file_path: "Imported Folder"}

    # Walk the directory to create folders
    for root, dirs, files in os.walk(file_path):
        parent_id = folder_map.get(root, root_folder_id)
        parent_path = folder_path_map.get(root, "Imported Folder")
        
        for d in dirs:
            dir_path = os.path.join(root, d)
            dir_id = str(uuid.uuid4())
            full_path = f"{parent_path}/{d}"
            
            folder_map[dir_path] = dir_id
            folder_path_map[dir_path] = full_path
            
            folders_to_insert.append({
                "id": dir_id,
                "mailbox_id": mailbox_id,
                "name": d,
                "full_path": full_path,
                "parent_id": parent_id,
                "total_count": 0,
                "unread_count": 0,
            })

    if folders_to_insert:
        await queries.insert_folder_batch(folders_to_insert)

    # Now process files
    for root, dirs, files in os.walk(file_path):
        folder_path = folder_path_map.get(root, "Imported Folder")
        
        batch = []
        for file in files:
            ext = os.path.splitext(file)[1].lower()
            full_file_path = os.path.join(root, file)
            
            try:
                if ext == ".eml":
                    parsed = await eml_parser.parse_single_eml(full_file_path, mailbox_id)
                    parsed["folder_path"] = folder_path
                    batch.append(parsed)
                elif ext == ".msg":
                    parsed = msg_parser.parse_msg_file(full_file_path, mailbox_id)
                    parsed["folder_path"] = folder_path
                    batch.append(parsed)
            except Exception as e:
                await queries.log_parse_error(
                    mailbox_id=mailbox_id,
                    folder_path=folder_path,
                    message_index=file,
                    error_type="parse_error",
                    error_detail=str(e)
                )

            if len(batch) >= 100:
                await queries.insert_email_batch(batch)
                indexed += len(batch)
                batch = []
                
                # Update progress
                await queries.update_job(
                    job_id, status="parsing", progress=min(indexed * 0.01, 99),
                    indexed_msgs=indexed,
                )
                
                # Check for cancellation
                job = await queries.get_job(job_id)
                if job and job.get("status") == "cancelled":
                    return False, indexed

        if batch:
            await queries.insert_email_batch(batch)
            indexed += len(batch)

    return True, indexed


def _get_redis_settings() -> RedisSettings:
    parsed = urlparse(REDIS_URL)
    return RedisSettings(
        host=parsed.hostname or "localhost",
        port=parsed.port or 6379,
        password=parsed.password,
    )


class WorkerSettings:
    """ARQ worker settings — run with: arq workers.parse_worker.WorkerSettings"""
    functions = [parse_mailbox_job]
    redis_settings = _get_redis_settings()
    max_jobs = 2  # Limit concurrent parsing (RAM-sensitive)
    job_timeout = 3600 * 6  # per chunk; large archives are split across tasks
