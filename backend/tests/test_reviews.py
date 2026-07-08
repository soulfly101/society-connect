"""Tests for POST /reviews/, GET /reviews/listing/{id}, GET /reviews/user/{id}"""
from tests.conftest import create_user, get_auth_token, auth_headers, make_listing


def _review_payload(reviewee_id, listing_id, rating=4.0, comment="Great!"):
    return {"rating": rating, "comment": comment, "reviewee_id": reviewee_id, "listing_id": listing_id}


# ── POST /reviews/ ────────────────────────────────────────────────────────────

def test_create_review_success(client, db):
    owner = create_user(db, "revowner@example.com")
    reviewer = create_user(db, "reviewer@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "reviewer@example.com")
    resp = client.post(
        "/reviews/",
        json=_review_payload(owner.id, listing.id),
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["rating"] == 4.0
    assert data["reviewer_id"] == reviewer.id
    assert data["reviewee_id"] == owner.id


def test_create_review_self_review_blocked(client, db):
    user = create_user(db, "selfrev@example.com")
    listing = make_listing(db, user.id)
    token = get_auth_token(client, "selfrev@example.com")
    resp = client.post(
        "/reviews/",
        json=_review_payload(user.id, listing.id),
        headers=auth_headers(token),
    )
    assert resp.status_code == 400
    assert "yourself" in resp.json()["detail"].lower()


def test_create_review_duplicate_blocked(client, db):
    owner = create_user(db, "duprevowner@example.com")
    reviewer = create_user(db, "dupreviewer@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "dupreviewer@example.com")
    payload = _review_payload(owner.id, listing.id)
    client.post("/reviews/", json=payload, headers=auth_headers(token))
    resp2 = client.post("/reviews/", json=payload, headers=auth_headers(token))
    assert resp2.status_code == 400
    assert "already reviewed" in resp2.json()["detail"].lower()


def test_create_review_rating_too_low(client, db):
    owner = create_user(db, "lowratingowner@example.com")
    reviewer = create_user(db, "lowratingrev@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "lowratingrev@example.com")
    resp = client.post(
        "/reviews/",
        json=_review_payload(owner.id, listing.id, rating=0.5),
        headers=auth_headers(token),
    )
    assert resp.status_code == 422


def test_create_review_rating_too_high(client, db):
    owner = create_user(db, "highratingowner@example.com")
    reviewer = create_user(db, "highratingrev@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "highratingrev@example.com")
    resp = client.post(
        "/reviews/",
        json=_review_payload(owner.id, listing.id, rating=5.5),
        headers=auth_headers(token),
    )
    assert resp.status_code == 422


def test_create_review_unauthenticated(client, db):
    owner = create_user(db, "unauthrevowner@example.com")
    listing = make_listing(db, owner.id)
    resp = client.post("/reviews/", json=_review_payload(owner.id, listing.id))
    assert resp.status_code == 401


# ── GET /reviews/listing/{id} ─────────────────────────────────────────────────

def test_get_listing_reviews(client, db):
    owner = create_user(db, "listrevowner@example.com")
    reviewer = create_user(db, "listreviewer@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "listreviewer@example.com")
    client.post("/reviews/", json=_review_payload(owner.id, listing.id, comment="Nice!"), headers=auth_headers(token))
    resp = client.get(f"/reviews/listing/{listing.id}")
    assert resp.status_code == 200
    assert len(resp.json()) >= 1
    assert resp.json()[0]["comment"] == "Nice!"


def test_get_listing_reviews_empty(client, db):
    owner = create_user(db, "emptyrevlisting@example.com")
    listing = make_listing(db, owner.id)
    resp = client.get(f"/reviews/listing/{listing.id}")
    assert resp.status_code == 200
    assert resp.json() == []


def test_get_listing_reviews_no_auth(client, db):
    owner = create_user(db, "noauthrevlisting@example.com")
    listing = make_listing(db, owner.id)
    resp = client.get(f"/reviews/listing/{listing.id}")
    assert resp.status_code == 200


# ── GET /reviews/user/{id} ────────────────────────────────────────────────────

def test_get_user_reviews(client, db):
    owner = create_user(db, "userrevowner@example.com")
    reviewer = create_user(db, "userreviewer@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "userreviewer@example.com")
    client.post("/reviews/", json=_review_payload(owner.id, listing.id), headers=auth_headers(token))
    resp = client.get(f"/reviews/user/{owner.id}")
    assert resp.status_code == 200
    assert len(resp.json()) >= 1
    assert resp.json()[0]["reviewee_id"] == owner.id


def test_get_user_reviews_empty(client, db):
    user = create_user(db, "norevs@example.com")
    resp = client.get(f"/reviews/user/{user.id}")
    assert resp.status_code == 200
    assert resp.json() == []
