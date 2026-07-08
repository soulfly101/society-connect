"""Tests for GET /saved/, GET /saved/ids, POST /saved/{id}, DELETE /saved/{id}"""
from tests.conftest import create_user, get_auth_token, auth_headers, make_listing


# ── POST /saved/{listing_id} ──────────────────────────────────────────────────

def test_save_listing_success(client, db):
    owner = create_user(db, "savedowner@example.com")
    saver = create_user(db, "saver@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "saver@example.com")
    resp = client.post(f"/saved/{listing.id}", headers=auth_headers(token))
    assert resp.status_code == 200
    assert resp.json() == {"saved": True}


def test_save_listing_already_saved(client, db):
    owner = create_user(db, "dupesaveown@example.com")
    saver = create_user(db, "dupesaver@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "dupesaver@example.com")
    client.post(f"/saved/{listing.id}", headers=auth_headers(token))
    resp2 = client.post(f"/saved/{listing.id}", headers=auth_headers(token))
    assert resp2.status_code == 409
    assert "already saved" in resp2.json()["detail"].lower()


def test_save_listing_not_found(client, db):
    create_user(db, "savenotfound@example.com")
    token = get_auth_token(client, "savenotfound@example.com")
    resp = client.post("/saved/99999", headers=auth_headers(token))
    assert resp.status_code == 404


def test_save_listing_unauthenticated(client, db):
    owner = create_user(db, "saveunauthown@example.com")
    listing = make_listing(db, owner.id)
    resp = client.post(f"/saved/{listing.id}")
    assert resp.status_code == 401


# ── DELETE /saved/{listing_id} ────────────────────────────────────────────────

def test_unsave_listing_success(client, db):
    owner = create_user(db, "unsaveown@example.com")
    saver = create_user(db, "unsaver@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "unsaver@example.com")
    client.post(f"/saved/{listing.id}", headers=auth_headers(token))
    resp = client.delete(f"/saved/{listing.id}", headers=auth_headers(token))
    assert resp.status_code == 200
    assert resp.json() == {"saved": False}


def test_unsave_listing_not_saved(client, db):
    owner = create_user(db, "notsavedowner@example.com")
    user = create_user(db, "notsaveduser@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "notsaveduser@example.com")
    resp = client.delete(f"/saved/{listing.id}", headers=auth_headers(token))
    assert resp.status_code == 404
    assert "not saved" in resp.json()["detail"].lower()


def test_unsave_listing_unauthenticated(client, db):
    owner = create_user(db, "unsaveunauthown@example.com")
    listing = make_listing(db, owner.id)
    resp = client.delete(f"/saved/{listing.id}")
    assert resp.status_code == 401


# ── GET /saved/ ───────────────────────────────────────────────────────────────

def test_get_saved_listings(client, db):
    owner = create_user(db, "getsvown@example.com")
    saver = create_user(db, "getsv@example.com")
    listing = make_listing(db, owner.id, title="Saved Listing Item")
    token = get_auth_token(client, "getsv@example.com")
    client.post(f"/saved/{listing.id}", headers=auth_headers(token))
    resp = client.get("/saved/", headers=auth_headers(token))
    assert resp.status_code == 200
    titles = [l["title"] for l in resp.json()]
    assert "Saved Listing Item" in titles


def test_get_saved_listings_user_isolation(client, db):
    owner = create_user(db, "isoown@example.com")
    saver1 = create_user(db, "isouser1@example.com")
    saver2 = create_user(db, "isouser2@example.com")
    listing = make_listing(db, owner.id, title="Isolated Save")
    token1 = get_auth_token(client, "isouser1@example.com")
    token2 = get_auth_token(client, "isouser2@example.com")
    client.post(f"/saved/{listing.id}", headers=auth_headers(token1))
    # saver2 has NOT saved anything
    resp = client.get("/saved/", headers=auth_headers(token2))
    assert resp.json() == []


def test_get_saved_empty(client, db):
    create_user(db, "emptysaved@example.com")
    token = get_auth_token(client, "emptysaved@example.com")
    resp = client.get("/saved/", headers=auth_headers(token))
    assert resp.status_code == 200
    assert resp.json() == []


def test_get_saved_unauthenticated(client):
    resp = client.get("/saved/")
    assert resp.status_code == 401


# ── GET /saved/ids ────────────────────────────────────────────────────────────

def test_get_saved_ids(client, db):
    owner = create_user(db, "idsown@example.com")
    saver = create_user(db, "idsuser@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "idsuser@example.com")
    client.post(f"/saved/{listing.id}", headers=auth_headers(token))
    resp = client.get("/saved/ids", headers=auth_headers(token))
    assert resp.status_code == 200
    assert listing.id in resp.json()


def test_get_saved_ids_empty(client, db):
    create_user(db, "emptyids@example.com")
    token = get_auth_token(client, "emptyids@example.com")
    resp = client.get("/saved/ids", headers=auth_headers(token))
    assert resp.status_code == 200
    assert resp.json() == []


def test_get_saved_ids_unauthenticated(client):
    resp = client.get("/saved/ids")
    assert resp.status_code == 401
