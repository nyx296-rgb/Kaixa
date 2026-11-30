# tests/conftest.py
# Keeps the test suite hermetic: every run uses a throwaway SQLite DB and
# explicit auth secrets instead of the developer's .env / mailexplorer.db.

import os
import shutil
import tempfile

_TEST_DIR = tempfile.mkdtemp(prefix="kaixa-tests-")

# Must be set before `db.queries` / `main` are imported by test modules.
os.environ["SQLITE_DB_PATH"] = os.path.join(_TEST_DIR, "test.db")
os.environ["JWT_SECRET"] = "test-jwt-secret-0123456789abcdef0123456789abcdef"
os.environ["SUPERADMIN_PASSWORD"] = "test-superadmin-password"
os.environ["UPLOAD_DIR"] = os.path.join(_TEST_DIR, "uploads")


def pytest_sessionfinish(session, exitstatus):
    shutil.rmtree(_TEST_DIR, ignore_errors=True)
