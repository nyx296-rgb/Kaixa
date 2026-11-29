"""Integration test for chunked, resumable mbox parsing."""

import mailbox
import os
from email.message import EmailMessage

import aiosqlite
import pytest

import workers.parse_worker as parse_worker
from db import queries
from services import job_manager


def _write_mbox(path, count):
    box = mailbox.mbox(str(path))
    box.lock()
    try:
        for i in range(count):
            msg = EmailMessage()
            msg["Subject"] = f"msg {i}"
            msg["From"] = "alice@example.com"
            msg["Date"] = "Mon, 1 Jan 2024 00:00:00 +0000"
            msg.set_content(f"body {i}")
            box.add(msg)
    finally:
        box.flush()
        box.unlock()
        box.close()


@pytest.mark.asyncio
async def test_mbox_parse_resumes_in_chunks(tmp_path, monkeypatch):
    monkeypatch.setattr(queries, "DB_PATH", str(tmp_path / "db.sqlite"))
    await queries.initialize_db()

    path = tmp_path / "mail.mbox"
    _write_mbox(path, 3)

    await queries.create_job("job-1", "mb-1")

    monkeypatch.setattr(parse_worker, "CHUNK_MAX_MESSAGES", 2)
    monkeypatch.setattr(parse_worker, "BATCH_SIZE", 2)

    enqueued = []

    async def fake_continuation(
        file_path, mailbox_id, job_id, file_format,
        next_offset=0, start_folder=0, start_msg=0,
    ):
        enqueued.append({"next_offset": next_offset})

    monkeypatch.setattr(job_manager, "enqueue_parse_continuation", fake_continuation)

    # First chunk: stops after the configured limit and schedules a continuation
    await parse_worker.parse_mailbox_job({}, str(path), "mb-1", "job-1", "mbox")

    job = await queries.get_job("job-1")
    assert job["status"] == "parsing"
    assert len(enqueued) == 1
    assert 0 < job["next_offset"] < os.path.getsize(path)
    assert job["indexed_msgs"] == 2

    # Second chunk resumes from the persisted checkpoint
    await parse_worker.parse_mailbox_job(
        {}, str(path), "mb-1", "job-1", "mbox", start_offset=enqueued[0]["next_offset"]
    )

    job = await queries.get_job("job-1")
    assert job["status"] == "ready"
    assert job["indexed_msgs"] == 3
    assert round(float(job["progress"])) == 100

    async with aiosqlite.connect(queries.DB_PATH) as conn:
        async with conn.execute("SELECT COUNT(*) FROM emails") as cursor:
            total = (await cursor.fetchone())[0]
    assert total == 3
