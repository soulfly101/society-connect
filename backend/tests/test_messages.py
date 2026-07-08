"""Tests for POST /messages/, GET /messages/unread-count, GET /messages/conversations, GET /messages/thread/"""
from tests.conftest import create_user, get_auth_token, auth_headers, make_listing


def _send(client, sender_token, receiver_id, listing_id, body="Hello"):
    return client.post(
        "/messages/",
        json={"receiver_id": receiver_id, "listing_id": listing_id, "body": body},
        headers=auth_headers(sender_token),
    )


# ── POST /messages/ ───────────────────────────────────────────────────────────

def test_send_message_success(client, db):
    sender = create_user(db, "msgsender@example.com")
    receiver = create_user(db, "msgreceiver@example.com")
    listing = make_listing(db, receiver.id)
    token = get_auth_token(client, "msgsender@example.com")
    resp = _send(client, token, receiver.id, listing.id, body="Is this available?")
    assert resp.status_code == 200
    data = resp.json()
    assert data["body"] == "Is this available?"
    assert data["sender_id"] == sender.id
    assert data["read"] is False


def test_send_message_to_self(client, db):
    user = create_user(db, "selfmsg@example.com")
    listing = make_listing(db, user.id)
    token = get_auth_token(client, "selfmsg@example.com")
    resp = _send(client, token, user.id, listing.id)
    assert resp.status_code == 400
    assert "cannot message yourself" in resp.json()["detail"].lower()


def test_send_message_unauthenticated(client, db):
    user = create_user(db, "unauthmsgreceiver@example.com")
    listing = make_listing(db, user.id)
    resp = client.post(
        "/messages/",
        json={"receiver_id": user.id, "listing_id": listing.id, "body": "Hi"},
    )
    assert resp.status_code == 401


# ── GET /messages/unread-count ────────────────────────────────────────────────

def test_unread_count_increments(client, db):
    sender = create_user(db, "ucsendr@example.com")
    receiver = create_user(db, "ucrecvr@example.com")
    listing = make_listing(db, sender.id)
    sender_token = get_auth_token(client, "ucsendr@example.com")
    receiver_token = get_auth_token(client, "ucrecvr@example.com")
    _send(client, sender_token, receiver.id, listing.id, "Msg 1")
    _send(client, sender_token, receiver.id, listing.id, "Msg 2")
    resp = client.get("/messages/unread-count", headers=auth_headers(receiver_token))
    assert resp.status_code == 200
    assert resp.json()["count"] >= 2


def test_unread_count_zero_after_reading(client, db):
    sender = create_user(db, "ucszsendr@example.com")
    receiver = create_user(db, "uczrecvr@example.com")
    listing = make_listing(db, sender.id)
    sender_token = get_auth_token(client, "ucszsendr@example.com")
    receiver_token = get_auth_token(client, "uczrecvr@example.com")
    _send(client, sender_token, receiver.id, listing.id, "Read me")
    # Read the thread as receiver — marks as read
    client.get(f"/messages/thread/{sender.id}/{listing.id}", headers=auth_headers(receiver_token))
    resp = client.get("/messages/unread-count", headers=auth_headers(receiver_token))
    assert resp.json()["count"] == 0


def test_unread_count_unauthenticated(client):
    resp = client.get("/messages/unread-count")
    assert resp.status_code == 401


# ── GET /messages/conversations ───────────────────────────────────────────────

def test_get_conversations(client, db):
    u1 = create_user(db, "convU1@example.com")
    u2 = create_user(db, "convU2@example.com")
    listing = make_listing(db, u1.id)
    t1 = get_auth_token(client, "convU1@example.com")
    t2 = get_auth_token(client, "convU2@example.com")
    _send(client, t2, u1.id, listing.id, "Hello")
    _send(client, t1, u2.id, listing.id, "Hi back")
    resp = client.get("/messages/conversations", headers=auth_headers(t1))
    assert resp.status_code == 200
    convs = resp.json()
    assert len(convs) >= 1
    conv = convs[0]
    assert "other_user_name" in conv
    assert "listing_title" in conv
    assert "last_message" in conv


def test_get_conversations_deduplicates(client, db):
    u1 = create_user(db, "dedupu1@example.com")
    u2 = create_user(db, "dedupu2@example.com")
    listing = make_listing(db, u1.id)
    t2 = get_auth_token(client, "dedupu2@example.com")
    t1 = get_auth_token(client, "dedupu1@example.com")
    _send(client, t2, u1.id, listing.id, "First")
    _send(client, t2, u1.id, listing.id, "Second")
    resp = client.get("/messages/conversations", headers=auth_headers(t1))
    # Should be exactly 1 conversation entry despite 2 messages
    entries = [c for c in resp.json() if c["other_user_id"] == u2.id and c["listing_id"] == listing.id]
    assert len(entries) == 1


def test_get_conversations_empty(client, db):
    create_user(db, "emptyconvuser@example.com")
    token = get_auth_token(client, "emptyconvuser@example.com")
    resp = client.get("/messages/conversations", headers=auth_headers(token))
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


def test_get_conversations_unauthenticated(client):
    resp = client.get("/messages/conversations")
    assert resp.status_code == 401


# ── GET /messages/thread/{other_user_id}/{listing_id} ────────────────────────

def test_get_thread_success(client, db):
    u1 = create_user(db, "thru1@example.com")
    u2 = create_user(db, "thru2@example.com")
    listing = make_listing(db, u1.id)
    t1 = get_auth_token(client, "thru1@example.com")
    t2 = get_auth_token(client, "thru2@example.com")
    _send(client, t2, u1.id, listing.id, "Message A")
    _send(client, t1, u2.id, listing.id, "Message B")
    resp = client.get(f"/messages/thread/{u2.id}/{listing.id}", headers=auth_headers(t1))
    assert resp.status_code == 200
    bodies = [m["body"] for m in resp.json()]
    assert "Message A" in bodies
    assert "Message B" in bodies


def test_get_thread_marks_read(client, db):
    sender = create_user(db, "markreadsendr@example.com")
    receiver = create_user(db, "markreadrecvr@example.com")
    listing = make_listing(db, sender.id)
    sender_token = get_auth_token(client, "markreadsendr@example.com")
    receiver_token = get_auth_token(client, "markreadrecvr@example.com")
    _send(client, sender_token, receiver.id, listing.id, "Unread msg")
    count_before = client.get("/messages/unread-count", headers=auth_headers(receiver_token)).json()["count"]
    client.get(f"/messages/thread/{sender.id}/{listing.id}", headers=auth_headers(receiver_token))
    count_after = client.get("/messages/unread-count", headers=auth_headers(receiver_token)).json()["count"]
    assert count_after < count_before


def test_get_thread_empty(client, db):
    u1 = create_user(db, "emptythru1@example.com")
    u2 = create_user(db, "emptythru2@example.com")
    listing = make_listing(db, u1.id)
    t1 = get_auth_token(client, "emptythru1@example.com")
    resp = client.get(f"/messages/thread/{u2.id}/{listing.id}", headers=auth_headers(t1))
    assert resp.status_code == 200
    assert resp.json() == []


def test_get_thread_unauthenticated(client):
    resp = client.get("/messages/thread/1/1")
    assert resp.status_code == 401
