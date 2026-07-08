"""Tests for GET /users/me, PUT /users/me, GET /users/{id}"""
from tests.conftest import create_user, get_auth_token, auth_headers


# ── GET /users/me ─────────────────────────────────────────────────────────────

def test_get_me_success(client, db):
    user = create_user(db, "me@example.com")
    token = get_auth_token(client, "me@example.com")
    resp = client.get("/users/me", headers=auth_headers(token))
    assert resp.status_code == 200
    data = resp.json()
    assert data["email"] == "me@example.com"
    assert data["id"] == user.id
    assert "password_hash" not in data


def test_get_me_no_token(client):
    resp = client.get("/users/me")
    assert resp.status_code == 401


def test_get_me_invalid_token(client):
    resp = client.get("/users/me", headers={"Authorization": "Bearer invalidtoken"})
    assert resp.status_code == 401


# ── PUT /users/me ─────────────────────────────────────────────────────────────

def test_update_me_success(client, db):
    create_user(db, "update@example.com", name="Original")
    token = get_auth_token(client, "update@example.com")
    resp = client.put(
        "/users/me",
        json={"name": "Updated", "bio": "New bio", "location": "Kumasi"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "Updated"
    assert data["bio"] == "New bio"
    assert data["location"] == "Kumasi"


def test_update_me_partial(client, db):
    create_user(db, "partial@example.com", name="KeepName")
    token = get_auth_token(client, "partial@example.com")
    # Only update bio — name should remain unchanged
    resp = client.put(
        "/users/me",
        json={"bio": "Just bio"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "KeepName"
    assert data["bio"] == "Just bio"


def test_update_me_unauthenticated(client):
    resp = client.put("/users/me", json={"name": "Hacker"})
    assert resp.status_code == 401


# ── GET /users/{id} ───────────────────────────────────────────────────────────

def test_get_user_by_id(client, db):
    user = create_user(db, "public@example.com", name="Public User")
    resp = client.get(f"/users/{user.id}")
    assert resp.status_code == 200
    data = resp.json()
    assert data["id"] == user.id
    assert data["name"] == "Public User"


def test_get_user_by_id_not_found(client):
    resp = client.get("/users/99999")
    assert resp.status_code == 404


def test_get_user_by_id_no_auth_required(client, db):
    user = create_user(db, "nonauthpublic@example.com")
    # No token — should still work
    resp = client.get(f"/users/{user.id}")
    assert resp.status_code == 200
