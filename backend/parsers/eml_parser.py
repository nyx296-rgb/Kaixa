# eml_parser.py
# Lazy parser for MBOX archives and EML files with robust encoding fallback

import os
import uuid
import json
import time
import mailbox
import chardet
from email.header import decode_header
from email.utils import parsedate_to_datetime
from typing import Generator, List, Dict, Any, Tuple, Optional

# How much of the body is kept in SQLite when indexing large mailboxes.
# The rest is loaded from the original file on demand.
SNIPPET_CHARS = int(os.getenv("BODY_SNIPPET_CHARS", "4000"))


def _strip_html(html: str) -> str:
    """Cheap tag strip used for FTS previews of HTML-only messages."""
    import re
    return re.sub(r'<[^>]+>', ' ', html)


def _estimate_payload_size(part) -> int:
    """Estimates the decoded size of a MIME part without decoding it into memory."""
    payload = part.get_payload(decode=False)
    if not payload:
        return 0
    if isinstance(payload, list):
        return 0
    if isinstance(payload, bytes):
        return len(payload)

    transfer_encoding = str(part.get("content-transfer-encoding") or "").strip().lower()
    if transfer_encoding == "base64":
        compact = "".join(payload.split())
        padding = len(compact) - len(compact.rstrip("="))
        return max(0, (len(compact) - padding) * 3 // 4)
    return len(payload.encode("utf-8", errors="ignore"))


def safe_decode(raw_bytes: bytes, declared_charset=None) -> str:
    """Decodes bytes to string using declared charset, falling back to chardet and replacement."""
    if not raw_bytes:
        return ""
    
    if isinstance(declared_charset, bytes):
        declared_charset = declared_charset.decode("ascii", errors="ignore")
    
    charsets_to_try = []
    if declared_charset and isinstance(declared_charset, str):
        charsets_to_try.append(declared_charset.strip().lower())
    
    # Common standard encodings to try
    charsets_to_try.extend(["utf-8", "latin1", "windows-1252", "ascii"])
    
    for charset in charsets_to_try:
        try:
            return raw_bytes.decode(charset)
        except (UnicodeDecodeError, LookupError):
            continue
            
    # Try auto-detecting
    try:
        detected = chardet.detect(raw_bytes)
        if detected and detected.get("charset"):
            return raw_bytes.decode(detected["charset"], errors="replace")
    except Exception:
        pass
        
    return raw_bytes.decode("utf-8", errors="replace")

def clean_header(header_val: Any) -> str:
    """Decodes email headers safely from RFC-2047 encoding (e.g. =?utf-8?Q?...?=)."""
    if not header_val:
        return ""
    
    if isinstance(header_val, bytes):
        return safe_decode(header_val)
    
    # Some libraries parse headers as list of tuples
    try:
        decoded_parts = decode_header(str(header_val))
        result = []
        for text, charset in decoded_parts:
            if isinstance(text, bytes):
                result.append(safe_decode(text, charset))
            else:
                result.append(text)
        return "".join(result)
    except Exception:
        return str(header_val)

def extract_addresses(header_val: Any) -> List[str]:
    """Extracts email addresses from fields like From, To, CC, BCC."""
    if not header_val:
        return []
    cleaned = clean_header(header_val)
    # Simple comma split for multiple addresses
    return [addr.strip() for addr in cleaned.split(",") if addr.strip()]

def parse_email_message(
    msg: mailbox.Message | Any,
    mailbox_id: str,
    folder_path: str,
    msg_key: int,
    lazy_body: bool = False,
    snippet_chars: int = SNIPPET_CHARS,
    body_offset: Optional[int] = None,
    raw_size: Optional[int] = None,
) -> Dict[str, Any]:
    """Parses a single email message structure into our standardized dictionary format.

    With ``lazy_body=True`` only a bounded snippet of the plain-text body is kept
    (HTML is discarded) so huge mailboxes do not inflate the database. ``body_full``
    tells the API whether the stored body is complete or must be read from the file.
    """
    email_id = str(uuid.uuid4())
    
    # 1. Parse Headers
    subject = clean_header(msg.get("subject", "(No Subject)"))
    sender = clean_header(msg.get("from", ""))
    recipients = extract_addresses(msg.get("to", ""))
    cc = extract_addresses(msg.get("cc", ""))
    bcc = extract_addresses(msg.get("bcc", ""))
    
    # Parse Date
    date_ts = int(time.time())
    date_val = msg.get("date")
    if date_val:
        if isinstance(date_val, bytes):
            date_val = safe_decode(date_val)
        try:
            dt = parsedate_to_datetime(date_val)
            date_ts = int(dt.timestamp())
        except Exception:
            pass # Use current timestamp fallback

    # Parse Importance
    importance_raw = msg.get("importance", "normal")
    if isinstance(importance_raw, bytes):
        importance_raw = safe_decode(importance_raw)
    importance_header = str(importance_raw).lower()
    importance = "normal"
    if "high" in importance_header or "urgent" in importance_header:
        importance = "high"
    elif "low" in importance_header:
        importance = "low"

    # 2. Extract bodies and attachments
    body_text_parts = []
    body_html_parts = []
    attachments = []
    text_chars = 0
    body_truncated = False

    def keep_text(text: str):
        """Accumulates plain text, stopping at the snippet budget when lazy."""
        nonlocal text_chars, body_truncated
        if not text:
            return
        if lazy_body and text_chars >= snippet_chars:
            body_truncated = True
            return
        body_text_parts.append(text)
        text_chars += len(text)

    # Walk multipart structures
    if msg.is_multipart():
        for part in msg.walk():
            content_type = str(part.get_content_type() or "")
            content_disposition = str(part.get("content-disposition", "") or "")
            
            # Check if attachment
            is_attachment = False
            if "attachment" in content_disposition:
                is_attachment = True
            
            filename = part.get_filename()
            if filename:
                if isinstance(filename, bytes):
                    filename = safe_decode(filename)
                else:
                    filename = clean_header(filename)
                is_attachment = True
                
            if is_attachment:
                # Attachment metadata only — contents are read from the raw file later
                attachments.append({
                    "id": str(uuid.uuid4()),
                    "filename": filename or f"attachment_{len(attachments)+1}",
                    "mime_type": content_type,
                    "size": _estimate_payload_size(part),
                    "raw_offset": len(attachments)  # Index within message for later extraction
                })
            else:
                # Text/HTML part
                payload = part.get_payload(decode=True)
                if payload:
                    charset = part.get_content_charset()
                    if isinstance(charset, bytes):
                        charset = safe_decode(charset)
                    decoded_text = safe_decode(payload, charset)
                    if content_type == "text/html":
                        if lazy_body:
                            # HTML body is never stored for large mailboxes
                            body_truncated = True
                            if not body_text_parts:
                                keep_text(_strip_html(decoded_text))
                        else:
                            body_html_parts.append(decoded_text)
                    else:
                        keep_text(decoded_text)
    else:
        # Simple non-multipart email
        content_type = str(msg.get_content_type() or "")
        payload = msg.get_payload(decode=True)
        if payload:
            charset = msg.get_content_charset()
            if isinstance(charset, bytes):
                charset = safe_decode(charset)
            decoded_text = safe_decode(payload, charset)
            if content_type == "text/html":
                if lazy_body:
                    body_truncated = True
                    keep_text(_strip_html(decoded_text))
                else:
                    body_html_parts.append(decoded_text)
            else:
                keep_text(decoded_text)

    body_text = "\n".join(body_text_parts) if body_text_parts else None
    body_html = None if lazy_body else ("\n".join(body_html_parts) if body_html_parts else None)
    
    # Auto-generate body_text from body_html if text is missing
    if not body_text and body_html:
        body_text = _strip_html(body_html)

    body_full = 1
    if lazy_body:
        if body_text and len(body_text) > snippet_chars:
            body_text = body_text[:snippet_chars]
            body_truncated = True
        body_full = 0 if body_truncated else 1

    has_attach = 1 if len(attachments) > 0 else 0

    return {
        "id": email_id,
        "mailbox_id": mailbox_id,
        "folder_path": folder_path,
        "subject": subject,
        "sender": sender,
        "recipients": json.dumps(recipients),
        "cc": json.dumps(cc),
        "bcc": json.dumps(bcc),
        "date_ts": date_ts,
        "body_text": body_text,
        "body_html": body_html,
        "is_read": 0,
        "importance": importance,
        "has_attach": has_attach,
        "raw_offset": msg_key,  # Byte offset (MBOX) or internal index for later retrieval
        "raw_size": raw_size or 0,
        "parse_error": None,
        "body_offset": body_offset,
        "body_full": body_full,
        "attachments": attachments
    }

def _iter_mbox_message_offsets(file_obj, start_offset: int = 0):
    """Yields (start, stop) byte offsets for each message, mirroring stdlib mbox rules.

    Unlike ``mailbox.mbox().keys()`` this does not build a TOC for the whole file,
    so memory stays constant on multi-hundred-GB archives.
    """
    file_obj.seek(start_offset)
    start = None
    last_was_empty = False

    while True:
        line_pos = file_obj.tell()
        line = file_obj.readline()
        if line.startswith(b"From "):
            if start is not None:
                # The blank line before the separator belongs to the previous message
                yield start, (line_pos - 1 if last_was_empty else line_pos)
            start = line_pos
            last_was_empty = False
        elif not line:
            if start is not None:
                yield start, line_pos
            break
        else:
            last_was_empty = not line.strip()


def _raw_to_message(raw: bytes):
    """Builds an email.message from raw MBOX bytes, stripping the unix-from line."""
    import email
    import email.policy

    unixfrom = None
    payload = raw
    if raw.startswith(b"From "):
        newline = raw.find(b"\n")
        if newline == -1:
            unixfrom, payload = raw.rstrip(b"\r"), b""
        else:
            unixfrom, payload = raw[:newline].rstrip(b"\r"), raw[newline + 1:]

    msg = email.message_from_bytes(payload, policy=email.policy.compat32)
    if unixfrom:
        msg.set_unixfrom(unixfrom.decode("latin-1", errors="replace"))
    return msg


def read_mbox_slice(file_path: str, offset: int, size: int) -> bytes:
    """Reads exactly one raw message from the MBOX without scanning the archive."""
    if not size or size <= 0 or offset is None:
        return b""
    with open(file_path, "rb") as f:
        return os.pread(f.fileno(), size, offset)


def load_mbox_message_details(file_path: str, offset: int, size: int) -> Dict[str, Any]:
    """Loads the complete body of a message straight from its byte offset."""
    raw = read_mbox_slice(file_path, offset, size)
    if not raw:
        return {"body_text": None, "body_html": None}

    msg = _raw_to_message(raw)
    parsed = parse_email_message(msg, "", "INBOX", offset, lazy_body=False)
    return {"body_text": parsed.get("body_text"), "body_html": parsed.get("body_html")}


def read_mbox_attachment_bytes(file_path: str, offset: int, size: int, att_index: int) -> bytes:
    """Extracts one attachment from the raw message slice referenced by offset/raw_size."""
    raw = read_mbox_slice(file_path, offset, size)
    if not raw:
        return b""

    msg = _raw_to_message(raw)
    current_index = 0
    for part in msg.walk():
        disposition = str(part.get("content-disposition", "") or "")
        if "attachment" in disposition or part.get_filename():
            if current_index == att_index:
                return part.get_payload(decode=True) or b""
            current_index += 1
    return b""


def iter_mbox_streaming(
    file_path: str,
    mailbox_id: str,
    batch_size: int = 500,
    start_offset: int = 0,
) -> Generator[Tuple[List[Dict[str, Any]], List[Dict[str, Any]], int, bool], None, None]:
    """Streams an MBOX by byte offset.

    Yields ``(emails_batch, errors_batch, next_offset, done)`` where ``next_offset``
    is a safe resume point (start of the next message) and ``done`` says whether the
    archive was fully scanned. Message ids are derived from the offset, so replaying
    a range is idempotent (INSERT OR REPLACE).
    """
    batch: List[Dict[str, Any]] = []
    errors: List[Dict[str, Any]] = []
    next_offset = start_offset

    with open(file_path, "rb") as f:
        fd = f.fileno()
        for start, stop in _iter_mbox_message_offsets(f, start_offset):
            try:
                raw = os.pread(fd, stop - start, start)
                batch.append(_parse_mbox_raw_message(raw, mailbox_id, start, stop))
            except Exception as e:
                import traceback
                errors.append({
                    "mailbox_id": mailbox_id,
                    "folder_path": "INBOX",
                    "message_index": start,
                    "error_type": "malformed_message",
                    "error_detail": f"{e}\n{traceback.format_exc()}",
                    "raw_preview": None,
                })
                # Keep a placeholder so the message count stays honest
                ghost_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"mailexplorer:{mailbox_id}:{start}"))
                batch.append({
                    "id": ghost_id,
                    "mailbox_id": mailbox_id,
                    "folder_path": "INBOX",
                    "subject": f"[Parse Error] Offset #{start}",
                    "sender": "System",
                    "recipients": json.dumps([]),
                    "cc": json.dumps([]),
                    "bcc": json.dumps([]),
                    "date_ts": int(time.time()),
                    "body_text": f"Error parsing this message: {str(e)}",
                    "body_html": f"<p style='color:red'>Error parsing this message: {str(e)}</p>",
                    "is_read": 0,
                    "importance": "normal",
                    "has_attach": 0,
                    "raw_offset": start,
                    "raw_size": stop - start,
                    "parse_error": str(e),
                    "body_offset": start,
                    "body_full": 1,
                    "attachments": [],
                })

            next_offset = stop
            if len(batch) >= batch_size:
                yield batch, errors, next_offset, False
                batch, errors = [], []

    yield batch, errors, next_offset, True


def _parse_mbox_raw_message(raw: bytes, mailbox_id: str, start: int, stop: int) -> Dict[str, Any]:
    """Parses one raw MBOX message into the lightweight index representation."""
    msg = _raw_to_message(raw)
    email_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"mailexplorer:{mailbox_id}:{start}"))

    parsed = parse_email_message(
        msg,
        mailbox_id,
        "INBOX",
        start,
        lazy_body=True,
        body_offset=start,
        raw_size=stop - start,
    )
    parsed["id"] = email_id

    # Stable attachment ids keep re-scans idempotent
    for index, attachment in enumerate(parsed.get("attachments", [])):
        attachment["id"] = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{email_id}:att:{index}"))
        attachment["email_id"] = email_id

    return parsed


async def parse_single_eml(file_path: str, mailbox_id: str) -> Dict[str, Any]:
    """Parses a single EML file into our database model."""
    import email
    import email.policy
    with open(file_path, "rb") as f:
        msg_bytes = f.read()
        
    msg = email.message_from_bytes(msg_bytes, policy=email.policy.compat32)
    parsed = parse_email_message(msg, mailbox_id, "INBOX", 0, raw_size=len(msg_bytes))
    parsed["raw_size"] = len(msg_bytes)
    return parsed
