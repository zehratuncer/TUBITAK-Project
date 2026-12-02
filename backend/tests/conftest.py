"""
Pytest configuration: isolate all backend tests into a temporary SQLite database
so running tests never pollutes or modifies the live data/eyetracking.db file.
"""
import os
import shutil
import tempfile
from pathlib import Path

_TEST_DB_DIR = tempfile.mkdtemp(prefix="eyetracking_test_db_")
_TEST_DB_PATH = Path(_TEST_DB_DIR) / "test_eyetracking.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_PATH}"


def pytest_unconfigure(config):
    """Dispose SQLAlchemy engine and remove temporary test database directory."""
    try:
        from backend.database import engine
        engine.dispose()
    except Exception:
        pass
    shutil.rmtree(_TEST_DB_DIR, ignore_errors=True)
