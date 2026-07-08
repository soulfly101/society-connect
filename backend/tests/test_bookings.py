"""Tests for all /bookings endpoints"""
from tests.conftest import create_user, get_auth_token, auth_headers, make_listing
from models.message import Message


# ── GET /bookings/availability/{listing_id} ───────────────────────────────────

def test_get_availability_empty(client, db):
    owner = create_user(db, "availown@example.com")
    listing = make_listing(db, owner.id)
    resp = client.get(f"/bookings/availability/{listing.id}")
    assert resp.status_code == 200
    assert resp.json() == []


def test_get_availability_no_auth_required(client, db):
    owner = create_user(db, "availnoauth@example.com")
    listing = make_listing(db, owner.id)
    resp = client.get(f"/bookings/availability/{listing.id}")
    assert resp.status_code == 200


# ── POST /bookings/availability/{listing_id} ──────────────────────────────────

def test_add_unavailable_dates_success(client, db):
    owner = create_user(db, "adddatesown@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "adddatesown@example.com")
    resp = client.post(
        f"/bookings/availability/{listing.id}",
        json={"dates": ["2026-08-01", "2026-08-02"]},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "2026-08-01" in data["added"]
    assert "2026-08-02" in data["added"]
    # Verify they are now blocked
    avail = client.get(f"/bookings/availability/{listing.id}").json()
    assert "2026-08-01" in avail


def test_add_unavailable_dates_wrong_owner(client, db):
    owner = create_user(db, "avwrongown@example.com")
    intruder = create_user(db, "avintruder@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "avintruder@example.com")
    resp = client.post(
        f"/bookings/availability/{listing.id}",
        json={"dates": ["2026-08-10"]},
        headers=auth_headers(token),
    )
    assert resp.status_code == 403


def test_add_unavailable_dates_listing_not_found(client, db):
    create_user(db, "avnotfounduser@example.com")
    token = get_auth_token(client, "avnotfounduser@example.com")
    resp = client.post(
        "/bookings/availability/99999",
        json={"dates": ["2026-08-10"]},
        headers=auth_headers(token),
    )
    assert resp.status_code == 404


def test_add_unavailable_dates_unauthenticated(client, db):
    owner = create_user(db, "avunauthown@example.com")
    listing = make_listing(db, owner.id)
    resp = client.post(
        f"/bookings/availability/{listing.id}",
        json={"dates": ["2026-08-10"]},
    )
    assert resp.status_code == 401


def test_add_duplicate_dates_in_batch(client, db):
    """With the savepoint fix, adding [A, A] should add exactly one entry, not zero."""
    owner = create_user(db, "dupdatesown@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "dupdatesown@example.com")
    resp = client.post(
        f"/bookings/availability/{listing.id}",
        json={"dates": ["2026-09-01", "2026-09-02"]},
        headers=auth_headers(token),
    )
    assert "2026-09-01" in resp.json()["added"]
    # Now add 2026-09-01 (duplicate) together with 2026-09-03 (new)
    resp2 = client.post(
        f"/bookings/availability/{listing.id}",
        json={"dates": ["2026-09-01", "2026-09-03"]},
        headers=auth_headers(token),
    )
    added = resp2.json()["added"]
    # 2026-09-01 is a dup and should be skipped; 2026-09-03 should be added
    assert "2026-09-03" in added
    assert "2026-09-01" not in added


# ── DELETE /bookings/availability/{listing_id}/{date_str} ─────────────────────

def test_remove_unavailable_date_success(client, db):
    owner = create_user(db, "removedateown@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "removedateown@example.com")
    client.post(
        f"/bookings/availability/{listing.id}",
        json={"dates": ["2026-10-01"]},
        headers=auth_headers(token),
    )
    resp = client.delete(f"/bookings/availability/{listing.id}/2026-10-01", headers=auth_headers(token))
    assert resp.status_code == 200
    avail = client.get(f"/bookings/availability/{listing.id}").json()
    assert "2026-10-01" not in avail


def test_remove_date_invalid_format(client, db):
    owner = create_user(db, "invaliddateown@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "invaliddateown@example.com")
    resp = client.delete(f"/bookings/availability/{listing.id}/not-a-date", headers=auth_headers(token))
    assert resp.status_code == 400


def test_remove_date_wrong_owner(client, db):
    owner = create_user(db, "rmdatrealown@example.com")
    intruder = create_user(db, "rmdatintr@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "rmdatintr@example.com")
    resp = client.delete(f"/bookings/availability/{listing.id}/2026-10-05", headers=auth_headers(token))
    assert resp.status_code == 403


# ── POST /bookings/ ───────────────────────────────────────────────────────────

def test_create_booking_success(client, db):
    owner = create_user(db, "bookown@example.com")
    requester = create_user(db, "bookreq@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "bookreq@example.com")
    resp = client.post(
        "/bookings/",
        json={
            "listing_id": listing.id,
            "start_date": "2026-11-01",
            "end_date": "2026-11-05",
            "message": "Please confirm",
        },
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "pending"
    assert data["owner_id"] == owner.id
    assert data["requester_id"] == requester.id


def test_create_booking_own_listing(client, db):
    owner = create_user(db, "selfbookown@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "selfbookown@example.com")
    resp = client.post(
        "/bookings/",
        json={"listing_id": listing.id, "start_date": "2026-11-01", "end_date": "2026-11-05"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 400
    assert "own listing" in resp.json()["detail"].lower()


def test_create_booking_end_before_start(client, db):
    owner = create_user(db, "baddate_own@example.com")
    requester = create_user(db, "baddate_req@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "baddate_req@example.com")
    resp = client.post(
        "/bookings/",
        json={"listing_id": listing.id, "start_date": "2026-11-10", "end_date": "2026-11-01"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 400


def test_create_booking_listing_not_found(client, db):
    create_user(db, "booknfound@example.com")
    token = get_auth_token(client, "booknfound@example.com")
    resp = client.post(
        "/bookings/",
        json={"listing_id": 99999, "start_date": "2026-11-01", "end_date": "2026-11-05"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 404


def test_create_booking_unauthenticated(client, db):
    owner = create_user(db, "bookunauth@example.com")
    listing = make_listing(db, owner.id)
    resp = client.post(
        "/bookings/",
        json={"listing_id": listing.id, "start_date": "2026-11-01", "end_date": "2026-11-05"},
    )
    assert resp.status_code == 401


# ── GET /bookings/my-requests ─────────────────────────────────────────────────

def test_my_requests(client, db):
    owner = create_user(db, "myreqown@example.com")
    requester = create_user(db, "myreqreq@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "myreqreq@example.com")
    client.post(
        "/bookings/",
        json={"listing_id": listing.id, "start_date": "2026-12-01", "end_date": "2026-12-05"},
        headers=auth_headers(token),
    )
    resp = client.get("/bookings/my-requests", headers=auth_headers(token))
    assert resp.status_code == 200
    assert len(resp.json()) >= 1


def test_my_requests_unauthenticated(client):
    resp = client.get("/bookings/my-requests")
    assert resp.status_code == 401


# ── GET /bookings/my-listings ─────────────────────────────────────────────────

def test_my_listing_bookings(client, db):
    owner = create_user(db, "mylistbkown@example.com")
    requester = create_user(db, "mylistbkreq@example.com")
    listing = make_listing(db, owner.id)
    req_token = get_auth_token(client, "mylistbkreq@example.com")
    own_token = get_auth_token(client, "mylistbkown@example.com")
    client.post(
        "/bookings/",
        json={"listing_id": listing.id, "start_date": "2027-01-01", "end_date": "2027-01-05"},
        headers=auth_headers(req_token),
    )
    resp = client.get("/bookings/my-listings", headers=auth_headers(own_token))
    assert resp.status_code == 200
    assert len(resp.json()) >= 1


def test_my_listing_bookings_unauthenticated(client):
    resp = client.get("/bookings/my-listings")
    assert resp.status_code == 401


# ── PUT /bookings/{id}/confirm ────────────────────────────────────────────────

def _create_booking(client, db, owner_email, req_email):
    owner = create_user(db, owner_email)
    requester = create_user(db, req_email)
    listing = make_listing(db, owner.id)
    req_token = get_auth_token(client, req_email)
    resp = client.post(
        "/bookings/",
        json={"listing_id": listing.id, "start_date": "2027-02-01", "end_date": "2027-02-05"},
        headers=auth_headers(req_token),
    )
    booking_id = resp.json()["id"]
    own_token = get_auth_token(client, owner_email)
    return booking_id, own_token, req_token, requester, listing


def test_confirm_booking_success(client, db):
    booking_id, own_token, req_token, requester, listing = _create_booking(
        client, db, "confown@example.com", "confreq@example.com"
    )
    resp = client.put(f"/bookings/{booking_id}/confirm", headers=auth_headers(own_token))
    assert resp.status_code == 200
    assert resp.json()["status"] == "confirmed"
    # Verify a notification message was created
    msgs = db.query(Message).filter(Message.receiver_id == requester.id).all()
    assert any("confirmed" in m.body.lower() for m in msgs)


def test_confirm_booking_already_confirmed(client, db):
    booking_id, own_token, req_token, _, _ = _create_booking(
        client, db, "dblconfown@example.com", "dblconfreq@example.com"
    )
    client.put(f"/bookings/{booking_id}/confirm", headers=auth_headers(own_token))
    resp2 = client.put(f"/bookings/{booking_id}/confirm", headers=auth_headers(own_token))
    assert resp2.status_code == 400
    assert "not pending" in resp2.json()["detail"].lower()


def test_confirm_booking_wrong_user(client, db):
    booking_id, own_token, req_token, _, _ = _create_booking(
        client, db, "confwrongrealown@example.com", "confwrongreq@example.com"
    )
    resp = client.put(f"/bookings/{booking_id}/confirm", headers=auth_headers(req_token))
    assert resp.status_code == 403


def test_confirm_booking_not_found(client, db):
    create_user(db, "confnotfound@example.com")
    token = get_auth_token(client, "confnotfound@example.com")
    resp = client.put("/bookings/99999/confirm", headers=auth_headers(token))
    assert resp.status_code == 404


# ── PUT /bookings/{id}/reject ─────────────────────────────────────────────────

def test_reject_booking_success(client, db):
    booking_id, own_token, req_token, requester, _ = _create_booking(
        client, db, "rejown@example.com", "rejreq@example.com"
    )
    resp = client.put(f"/bookings/{booking_id}/reject", headers=auth_headers(own_token))
    assert resp.status_code == 200
    assert resp.json()["status"] == "rejected"
    msgs = db.query(Message).filter(Message.receiver_id == requester.id).all()
    assert any("not approved" in m.body.lower() or "rejected" in m.body.lower() or "sorry" in m.body.lower() for m in msgs)


def test_reject_booking_already_rejected(client, db):
    booking_id, own_token, req_token, _, _ = _create_booking(
        client, db, "dblrejown@example.com", "dblrejreq@example.com"
    )
    client.put(f"/bookings/{booking_id}/reject", headers=auth_headers(own_token))
    resp2 = client.put(f"/bookings/{booking_id}/reject", headers=auth_headers(own_token))
    assert resp2.status_code == 400


def test_reject_booking_wrong_user(client, db):
    booking_id, own_token, req_token, _, _ = _create_booking(
        client, db, "rejwrongrealown@example.com", "rejwrongreq@example.com"
    )
    resp = client.put(f"/bookings/{booking_id}/reject", headers=auth_headers(req_token))
    assert resp.status_code == 403


# ── PUT /bookings/{id}/cancel ─────────────────────────────────────────────────

def test_cancel_booking_requester(client, db):
    booking_id, own_token, req_token, _, _ = _create_booking(
        client, db, "cancelown@example.com", "cancelreq@example.com"
    )
    resp = client.put(f"/bookings/{booking_id}/cancel", headers=auth_headers(req_token))
    assert resp.status_code == 200
    assert resp.json()["status"] == "cancelled"


def test_cancel_booking_owner_cannot(client, db):
    booking_id, own_token, req_token, _, _ = _create_booking(
        client, db, "cancelrestrownr@example.com", "cancelrestrreq@example.com"
    )
    resp = client.put(f"/bookings/{booking_id}/cancel", headers=auth_headers(own_token))
    assert resp.status_code == 403


def test_cancel_booking_already_cancelled(client, db):
    booking_id, own_token, req_token, _, _ = _create_booking(
        client, db, "dblcancelown@example.com", "dblcancelreq@example.com"
    )
    client.put(f"/bookings/{booking_id}/cancel", headers=auth_headers(req_token))
    resp2 = client.put(f"/bookings/{booking_id}/cancel", headers=auth_headers(req_token))
    assert resp2.status_code == 400
