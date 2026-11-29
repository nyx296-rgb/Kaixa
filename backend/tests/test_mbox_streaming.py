"""Tests for the offset-based MBOX index (no full TOC, lazy body)."""

import mailbox
import os
import tempfile
from email.message import EmailMessage

import pytest

from parsers.eml_parser import (
    SNIPPET_CHARS,
    iter_mbox_streaming,
    load_mbox_message_details,
    read_mbox_attachment_bytes,
)


def _message(subject, body, html=None, attachment=None):
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = "alice@example.com"
    msg["To"] = "bob@example.com"
    msg["Date"] = "Mon, 1 Jan 2024 00:00:00 +0000"
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")
    if attachment:
        msg.add_attachment(
            attachment,
            maintype="application",
            subtype="octet-stream",
            filename="note.bin",
        )
    return msg


@pytest.fixture()
def mbox_path():
    fd, path = tempfile.mkstemp(suffix=".mbox")
    os.close(fd)

    box = mailbox.mbox(path)
    box.lock()
    try:
        box.add(_message("Short text", "short body"))
        box.add(_message("Large text", "y" * (SNIPPET_CHARS + 500)))
        box.add(_message("With attachment", "see attached", attachment=b"hello attachment"))
    finally:
        box.flush()
        box.unlock()
        box.close()

    yield path
    os.remove(path)


def _collect(path, batch_size=2, start_offset=0):
    emails, errors = [], []
    next_offset, done = start_offset, False
    for batch, batch_errors, next_offset, done in iter_mbox_streaming(
        path, "mb-test", batch_size=batch_size, start_offset=start_offset
    ):
        emails.extend(batch)
        errors.extend(batch_errors)
    return emails, errors, next_offset, done


def test_streams_every_message_with_byte_offsets(mbox_path):
    emails, errors, next_offset, done = _collect(mbox_path)

    assert done is True
    assert len(errors) == 0
    assert [e["subject"] for e in emails] == ["Short text", "Large text", "With attachment"]
    assert next_offset == os.path.getsize(mbox_path)

    for previous, current in zip(emails, emails[1:]):
        assert previous["body_offset"] < current["body_offset"]
    for email in emails:
        assert email["body_offset"] is not None
        assert email["raw_size"] > 0
        assert email["raw_offset"] == email["body_offset"]


def test_lazy_index_keeps_only_a_snippet(mbox_path):
    emails, _, _, _ = _collect(mbox_path)
    by_subject = {e["subject"]: e for e in emails}

    short = by_subject["Short text"]
    assert short["body_full"] == 1
    assert short["body_text"].strip() == "short body"
    assert short["body_html"] is None

    large = by_subject["Large text"]
    assert large["body_full"] == 0
    assert len(large["body_text"]) <= SNIPPET_CHARS
    assert large["body_html"] is None


def test_resume_from_checkpoint_is_stable_and_complete(mbox_path):
    full, _, _, _ = _collect(mbox_path, batch_size=1)

    first, _, checkpoint, done = _collect(mbox_path, batch_size=1)
    assert done is True
    # Simulate a chunk boundary after the first message
    checkpoint = first[0]["body_offset"] + first[0]["raw_size"]

    rest, _, _, done = _collect(mbox_path, batch_size=1, start_offset=checkpoint)
    assert done is True

    combined = [first[0]] + rest
    assert len(combined) == len(full)
    # Deterministic ids make re-scans idempotent
    assert [e["id"] for e in combined] == [e["id"] for e in full]


def test_full_body_is_loaded_on_demand(mbox_path):
    emails, _, _, _ = _collect(mbox_path)
    large = next(e for e in emails if e["subject"] == "Large text")

    details = load_mbox_message_details(
        mbox_path, large["body_offset"], large["raw_size"]
    )

    stored = details["body_text"].strip()
    assert len(stored) == SNIPPET_CHARS + 500
    assert stored == "y" * (SNIPPET_CHARS + 500)


def test_attachment_is_read_from_its_byte_offset(mbox_path):
    emails, _, _, _ = _collect(mbox_path)
    with_attachment = next(e for e in emails if e["subject"] == "With attachment")

    assert with_attachment["has_attach"] == 1
    attachment = with_attachment["attachments"][0]
    assert attachment["size"] > 0

    data = read_mbox_attachment_bytes(
        mbox_path,
        with_attachment["body_offset"],
        with_attachment["raw_size"],
        attachment["raw_offset"],
    )
    assert data == b"hello attachment"
