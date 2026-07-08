"""Tests for POST /auth/register and POST /auth/login"""
import pytest
from tests.conftest import create_user, get_auth_token


# ── Register ─────────────────────────────────────────────────────────────────

def test_register_success(client):
    resp = client.post("/auth/register", json={
        "name": "Alice",
        "email": "alice@example.com",
        "password": "secret123",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["email"] == "alice@example.com"
    assert data["name"] == "Alice"
    assert "id" in data
    assert data["verified"] is False
    assert "password" not in data
    assert "password_hash" not in data


def test_register_with_optional_fields(client):
    resp = client.post("/auth/register", json={
        "name": "Bob",
        "email": "bob@example.com",
        "password": "secret123",
        "bio": "I am Bob",
        "location": "Accra",
        "phone": "+233123456789",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["bio"] == "I am Bob"
    assert data["location"] == "Accra"
    assert data["phone"] == "+233123456789"


def test_register_duplicate_email(client, db):
    create_user(db, "dup@example.com", name="First")
    resp = client.post("/auth/register", json={
        "name": "Second",
        "email": "dup@example.com",
        "password": "secret123",
    })
    assert resp.status_code == 400
    assert "already registered" in resp.json()["detail"].lower()


def test_register_missing_name(client):
    resp = client.post("/auth/register", json={
        "email": "noname@example.com",
        "password": "secret123",
    })
    assert resp.status_code == 422


def test_register_missing_password(client):
    resp = client.post("/auth/register", json={
        "name": "NoPwd",
        "email": "nopwd@example.com",
    })
    assert resp.status_code == 422


def test_register_invalid_email(client):
    resp = client.post("/auth/register", json={
        "name": "BadEmail",
        "email": "not-an-email",
        "password": "secret123",
    })
    assert resp.status_code == 422


# ── Login ─────────────────────────────────────────────────────────────────────

def test_login_success(client, db):
    create_user(db, "login@example.com", password="mypassword")
    resp = client.post(
        "/auth/login",
        data={"username": "login@example.com", "password": "mypassword"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_wrong_password(client, db):
    create_user(db, "wrongpwd@example.com", password="correct")
    resp = client.post(
        "/auth/login",
        data={"username": "wrongpwd@example.com", "password": "wrong"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert resp.status_code == 401


def test_login_unknown_email(client):
    resp = client.post(
        "/auth/login",
        data={"username": "nobody@example.com", "password": "pass"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert resp.status_code == 401


def test_login_empty_body(client):
    resp = client.post(
        "/auth/login",
        data={},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert resp.status_code == 422
