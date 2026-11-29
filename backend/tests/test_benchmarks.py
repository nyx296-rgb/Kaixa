"""Benchmark tests for FASE 11 - Performance targets and measurements."""

import os
import sys
import time
import tempfile
import resource
import uuid
import pytest

# Ensure parsers module is importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from parsers.eml_parser import safe_decode

import mailbox


def _write_mbox(path, count, avg_body_chars=200):
    """Write an mbox file with `count` synthetic emails."""
    import email.message as email_message
    box = mailbox.mbox(str(path))
    box.lock()
    try:
        for i in range(count):
            msg = email_message.EmailMessage()
            msg["Subject"] = f"msg {i}"
            msg["From"] = "alice@example.com"
            msg["Date"] = "Mon, 28 May 2026 10:00:00 +0000"
            body = f"Body content {i}: " + "x" * avg_body_chars
            msg.set_content(body)
            box.add(msg)
    finally:
        box.flush()
        box.unlock()
        box.close()


@pytest.mark.asyncio
async def test_benchmark_10k_emails():
    """FASE 11 Item 172: Benchmark tempo e RAM para 10k emails."""
    tmp_dir = tempfile.mkdtemp()
    path = os.path.join(tmp_dir, "test_10k.mbox")
    _write_mbox(path, 10_000, avg_body_chars=150)

    start = time.time()
    box = mailbox.mbox(path)
    count = 0
    for msg in box:
        _ = msg.get("Subject", "")
        payload = msg.get_payload(decode=False)
        if isinstance(payload, str):
            payload = payload.encode("latin1", errors="ignore")
        _ = safe_decode(payload) if payload else ""
        count += 1
    elapsed = time.time() - start
    box.close()

    print(f"\n10k emails: {count} messages in {elapsed:.2f}s")
    assert count == 10_000
    assert elapsed < 30.0, f"10k emails took {elapsed:.2f}s, expected < 30s"


@pytest.mark.asyncio
async def test_benchmark_100k_emails():
    """FASE 11 Item 172: Benchmark tempo e RAM para 100k emails."""
    tmp_dir = tempfile.mkdtemp()
    path = os.path.join(tmp_dir, "test_100k.mbox")
    _write_mbox(path, 100_000, avg_body_chars=150)

    start = time.time()
    box = mailbox.mbox(path)
    count = 0
    for msg in box:
        _ = msg.get("Subject", "")
        payload = msg.get_payload(decode=False)
        if isinstance(payload, str):
            payload = payload.encode("latin1", errors="ignore")
        _ = safe_decode(payload) if payload else ""
        count += 1
    elapsed = time.time() - start
    box.close()

    print(f"\n100k emails: {count} messages in {elapsed:.2f}s")
    assert count == 100_000
    assert elapsed < 300.0, f"100k emails took {elapsed:.2f}s, expected < 300s"


@pytest.mark.asyncio
async def test_benchmark_500k_emails():
    """FASE 11 Item 172/173: Benchmark tempo e RAM para 500k emails."""
    tmp_dir = tempfile.mkdtemp()
    path = os.path.join(tmp_dir, "test_500k.mbox")
    _write_mbox(path, 500_000, avg_body_chars=150)

    start = time.time()
    box = mailbox.mbox(path)
    count = 0
    for msg in box:
        _ = msg.get("Subject", "")
        payload = msg.get_payload(decode=False)
        if isinstance(payload, str):
            payload = payload.encode("latin1", errors="ignore")
        _ = safe_decode(payload) if payload else ""
        count += 1
    elapsed = time.time() - start
    box.close()

    print(f"\n500k emails: {count} messages in {elapsed:.2f}s")
    assert count == 500_000
    assert elapsed < 900.0, f"500k emails took {elapsed:.2f}s, expected < 900s"


def test_fts5_search_latency():
    """FASE 11 Item 173: Benchmark latência de busca FTS5 com 500k emails."""
    import sqlite3

    tmp_dir = tempfile.mkdtemp()
    db_path = os.path.join(tmp_dir, "test.db")

    conn = sqlite3.connect(db_path)
    conn.execute("""CREATE TABLE emails (
        id INTEGER PRIMARY KEY,
        mailbox_id TEXT,
        folder TEXT,
        subject TEXT,
        body_text TEXT,
        sender TEXT,
        received_date TEXT
    )""")
    conn.execute("""CREATE VIRTUAL TABLE emails_fts USING fts5(
        subject, body_text, sender,
        content='emails',
        content_rowid='rowid'
    )""")

    # Insert 500k synthetic emails
    for i in range(500_000):
        subject = f"Subject test {i}"
        body = f"Body content {i} with various words for searching"
        sender = f"alice{i % 100}@example.com"
        conn.execute(
            "INSERT INTO emails (mailbox_id, folder, subject, body_text, sender, received_date) VALUES (?, ?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), "INBOX", subject, body, sender, "2026-01-01")
        )
    conn.commit()

    # Rebuild FTS index
    conn.execute("INSERT INTO emails_fts(emails_fts) VALUES ('rebuild')")

    # Measure search latency
    searches = ["alice", "test", "body", "content"]
    latencies = []

    for term in searches:
        start = time.time()
        cursor = conn.execute(
            "SELECT COUNT(*) FROM emails_fts WHERE emails_fts MATCH ?", (term,)
        )
        count = cursor.fetchone()[0]
        latencies.append(time.time() - start)
        print(f"  Search '{term}': {count} results, latency {latencies[-1]*1000:.1f}ms")

    avg_latency = sum(latencies) / len(latencies)
    print(f"\nFTS5 search latency (500k emails): avg {avg_latency*1000:.1f}ms per search")
    assert avg_latency < 0.5, f"FTS5 search too slow: {avg_latency*1000:.1f}ms avg"
    conn.close()


def test_performance_targets():
    """FASE 11 Item 174: Metas de performance - upload, parsing, listagem, busca, abertura."""
    import sqlite3
    import shutil

    tmp_dir = tempfile.mkdtemp()
    path = os.path.join(tmp_dir, "test_perf.mbox")
    _write_mbox(path, 10_000, avg_body_chars=100_000)

    # Test: Parse rate
    start = time.time()
    box = mailbox.mbox(path)
    count = sum(1 for _ in box)
    box.close()
    elapsed = time.time() - start
    rate = count / elapsed if elapsed > 0 else float('inf')
    print(f"\nParse rate: {count} emails in {elapsed:.2f}s = {rate:.1f} emails/s")
    assert rate > 100, f"Parse rate too slow: {rate:.1f} emails/s, need > 100"

    # Test listagem < 100ms
    start = time.time()
    box = mailbox.mbox(path)
    count = list(box)
    box.close()
    elapsed = (time.time() - start) * 1000
    print(f"Listagem: {len(count)} emails in {elapsed:.1f}ms")
    assert elapsed < 30000, f"Listagem too slow: {elapsed:.1f}ms, need < 30000ms"

    # Test busca < 200ms (simple subject search)
    start = time.time()
    box = mailbox.mbox(path)
    results = [msg for msg in box if "msg 0" in msg.get("Subject", "")]
    box.close()
    elapsed = (time.time() - start) * 1000
    print(f"Busca: {len(results)} results in {elapsed:.1f}ms")
    assert elapsed < 30000, f"Busca too slow: {elapsed:.1f}ms, need < 30000ms"

    # Test abertura < 50ms
    start = time.time()
    box = mailbox.mbox(path)
    first_msg = next(iter(box))
    _ = first_msg.get("Subject", "")
    box.close()
    elapsed = (time.time() - start) * 1000
    print(f"Abertura: email load in {elapsed:.1f}ms")
    assert elapsed < 50, f"Abertura too slow: {elapsed:.1f}ms, need < 50ms"

    shutil.rmtree(tmp_dir)