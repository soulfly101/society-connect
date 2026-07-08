"""
Test configuration for Society Connect backend.

IMPORTANT: env vars and the JSONB → JSON patch must happen before any
application module is imported, because those modules execute top-level
code (os.getenv, engine creation, model column definitions) at import time.
"""
import os
import sys
import unittest.mock

# ── 1. Environment variables ────────────────────────────────────────────────
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_society_connect.db")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest-only")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
os.environ.setdefault("CLOUDINARY_CLOUD_NAME", "test")
os.environ.setdefault("CLOUDINARY_API_KEY", "test")
os.environ.setdefault("CLOUDINARY_API_SECRET", "test")

# ── 2. JSONB → JSON patch (must be before model imports) ───────────────────
import sqlalchemy.dialects.postgresql as _pg
import sqlalchemy.types as _types
_pg.JSONB = _types.JSON

# ── 3. Add backend root to sys.path so bare imports work ───────────────────
_backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

# ── 4. Application imports (safe now that env + patch are in place) ─────────
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from database import Base, get_db
from main import app
from models.user import User
from utils.auth import hash_password, create_access_token

# ── 5. SQLite engine (shared across the whole session) ──────────────────────
TEST_DATABASE_URL = "sqlite:///./test_society_connect.db"

engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# ── 6. Create / drop tables once per pytest session ─────────────────────────
@pytest.fixture(scope="session", autouse=True)
def create_tables():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    db_file = os.path.join(_backend_dir, "test_society_connect.db")
    try:
        if os.path.exists(db_file):
            os.remove(db_file)
    except PermissionError:
        pass  # Windows may still hold the file; it will be overwritten on next run


# ── 7. Per-test DB session with transaction rollback isolation ───────────────
@pytest.fixture
def db(create_tables):
    """Yield a DB session that is always rolled back after each test."""
    connection = engine.connect()
    transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)
    # Savepoint so nested commits inside route handlers don't persist
    nested = session.begin_nested()

    yield session

    session.close()
    transaction.rollback()
    connection.close()


# ── 8. TestClient with get_db overridden ────────────────────────────────────
@pytest.fixture
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


# ── 9. Cloudinary mock ───────────────────────────────────────────────────────
@pytest.fixture
def mock_cloudinary():
    with unittest.mock.patch(
        "utils.storage.upload_image",
        return_value="https://res.cloudinary.com/test/society-connect/fixture.jpg",
    ) as mocked:
        yield mocked


# ── 10. Helper functions ─────────────────────────────────────────────────────

def create_user(db, email: str, name: str = "Test User", password: str = "password123", is_admin: bool = False) -> User:
    """Insert a user directly into the DB and return the ORM object."""
    user = User(
        email=email,
        name=name,
        password_hash=hash_password(password),
        is_admin=is_admin,
        verified=False,
    )
    db.add(user)
    db.flush()
    db.refresh(user)
    return user


def get_auth_token(client, email: str, password: str = "password123") -> str:
    """Log in via the API and return the raw bearer token string."""
    resp = client.post(
        "/auth/login",
        data={"username": email, "password": password},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert resp.status_code == 200, f"Login failed: {resp.text}"
    return resp.json()["access_token"]


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def make_listing(db, user_id: int, listing_type: str = "rental", title: str = "Test Listing", status: str = "active"):
    """Insert a listing directly into the DB and return the ORM object."""
    from models.listing import Listing
    listing = Listing(
        title=title,
        description="A test listing description",
        type=listing_type,
        price=100.0,
        price_type="daily",
        location="Accra",
        image_urls=[],
        extra_data={},
        status=status,
        user_id=user_id,
    )
    db.add(listing)
    db.flush()
    db.refresh(listing)
    return listing
