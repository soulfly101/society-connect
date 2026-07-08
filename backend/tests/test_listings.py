"""Tests for all /listings endpoints"""
import io
import pytest
from tests.conftest import create_user, get_auth_token, auth_headers, make_listing


# ── POST /listings/ ───────────────────────────────────────────────────────────

def test_create_listing_success(client, db):
    create_user(db, "owner@example.com")
    token = get_auth_token(client, "owner@example.com")
    resp = client.post(
        "/listings/",
        json={"title": "Garden Hose", "description": "A long hose", "type": "rental", "price": 10.0, "price_type": "daily"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["title"] == "Garden Hose"
    assert data["status"] == "active"
    assert data["type"] == "rental"
    assert "id" in data


def test_create_listing_unauthenticated(client):
    resp = client.post(
        "/listings/",
        json={"title": "X", "description": "Y", "type": "job"},
    )
    assert resp.status_code == 401


def test_create_listing_missing_title(client, db):
    create_user(db, "nontitle@example.com")
    token = get_auth_token(client, "nontitle@example.com")
    resp = client.post(
        "/listings/",
        json={"description": "desc", "type": "job"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 422


def test_create_listing_missing_description(client, db):
    create_user(db, "nodesc@example.com")
    token = get_auth_token(client, "nodesc@example.com")
    resp = client.post(
        "/listings/",
        json={"title": "T", "type": "job"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 422


# ── GET /listings/ ────────────────────────────────────────────────────────────

def test_get_all_listings(client, db):
    owner = create_user(db, "lister@example.com")
    make_listing(db, owner.id, listing_type="job", title="Developer Job")
    make_listing(db, owner.id, listing_type="rental", title="Apartment Rental")
    resp = client.get("/listings/")
    assert resp.status_code == 200
    titles = [l["title"] for l in resp.json()]
    assert "Developer Job" in titles
    assert "Apartment Rental" in titles


def test_get_listings_no_auth_required(client, db):
    owner = create_user(db, "publiclister@example.com")
    make_listing(db, owner.id)
    resp = client.get("/listings/")
    assert resp.status_code == 200


def test_get_listings_excludes_paused(client, db):
    owner = create_user(db, "pauser@example.com")
    make_listing(db, owner.id, title="Visible", status="active")
    make_listing(db, owner.id, title="Hidden Paused", status="paused")
    resp = client.get("/listings/")
    titles = [l["title"] for l in resp.json()]
    assert "Hidden Paused" not in titles


def test_get_listings_filter_by_type(client, db):
    owner = create_user(db, "typefilter@example.com")
    make_listing(db, owner.id, listing_type="job", title="A Job")
    make_listing(db, owner.id, listing_type="skill", title="A Skill")
    resp = client.get("/listings/?type=job")
    data = resp.json()
    for item in data:
        assert item["type"] == "job"


def test_get_listings_search(client, db):
    owner = create_user(db, "searcher@example.com")
    make_listing(db, owner.id, title="Unique Garden Hose XYZ")
    make_listing(db, owner.id, title="Totally Unrelated Thing")
    resp = client.get("/listings/?search=Garden+Hose+XYZ")
    titles = [l["title"] for l in resp.json()]
    assert "Unique Garden Hose XYZ" in titles
    assert "Totally Unrelated Thing" not in titles


def test_get_listings_empty(client):
    resp = client.get("/listings/")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


def test_get_listings_pagination(client, db):
    owner = create_user(db, "paginator@example.com")
    for i in range(5):
        make_listing(db, owner.id, title=f"Paginated Item {i}")
    resp = client.get("/listings/?skip=0&limit=2")
    assert resp.status_code == 200
    assert len(resp.json()) <= 2


# ── GET /listings/my-listings ────────────────────────────────────────────────

def test_my_listings_includes_all_statuses(client, db):
    owner = create_user(db, "mylistings@example.com")
    make_listing(db, owner.id, title="Active One", status="active")
    make_listing(db, owner.id, title="Paused One", status="paused")
    make_listing(db, owner.id, title="Closed One", status="closed")
    token = get_auth_token(client, "mylistings@example.com")
    resp = client.get("/listings/my-listings", headers=auth_headers(token))
    assert resp.status_code == 200
    titles = [l["title"] for l in resp.json()]
    assert "Active One" in titles
    assert "Paused One" in titles
    assert "Closed One" in titles


def test_my_listings_unauthenticated(client):
    resp = client.get("/listings/my-listings")
    assert resp.status_code == 401


def test_my_listings_empty(client, db):
    create_user(db, "emptyowner@example.com")
    token = get_auth_token(client, "emptyowner@example.com")
    resp = client.get("/listings/my-listings", headers=auth_headers(token))
    assert resp.status_code == 200
    assert resp.json() == []


# ── GET /listings/{id} ───────────────────────────────────────────────────────

def test_get_listing_by_id(client, db):
    owner = create_user(db, "getbyid@example.com")
    listing = make_listing(db, owner.id, title="Specific Listing")
    resp = client.get(f"/listings/{listing.id}")
    assert resp.status_code == 200
    assert resp.json()["title"] == "Specific Listing"


def test_get_listing_by_id_paused_still_visible(client, db):
    owner = create_user(db, "pausedvis@example.com")
    listing = make_listing(db, owner.id, status="paused")
    resp = client.get(f"/listings/{listing.id}")
    assert resp.status_code == 200


def test_get_listing_by_id_not_found(client):
    resp = client.get("/listings/99999")
    assert resp.status_code == 404


# ── PUT /listings/{id} ───────────────────────────────────────────────────────

def test_update_listing_owner(client, db):
    owner = create_user(db, "updater@example.com")
    listing = make_listing(db, owner.id, title="Old Title")
    token = get_auth_token(client, "updater@example.com")
    resp = client.put(
        f"/listings/{listing.id}",
        json={"title": "New Title"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    assert resp.json()["title"] == "New Title"


def test_update_listing_wrong_user(client, db):
    owner = create_user(db, "realowner@example.com")
    other = create_user(db, "intruder@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "intruder@example.com")
    resp = client.put(
        f"/listings/{listing.id}",
        json={"title": "Hacked"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 403


def test_update_listing_unauthenticated(client, db):
    owner = create_user(db, "unauthupdater@example.com")
    listing = make_listing(db, owner.id)
    resp = client.put(f"/listings/{listing.id}", json={"title": "X"})
    assert resp.status_code == 401


def test_update_listing_not_found(client, db):
    create_user(db, "notfoundupd@example.com")
    token = get_auth_token(client, "notfoundupd@example.com")
    resp = client.put("/listings/99999", json={"title": "X"}, headers=auth_headers(token))
    assert resp.status_code == 404


def test_update_listing_status_to_paused_hides_from_browse(client, db):
    owner = create_user(db, "statushider@example.com")
    listing = make_listing(db, owner.id, title="Soon Paused")
    token = get_auth_token(client, "statushider@example.com")
    client.put(f"/listings/{listing.id}", json={"status": "paused"}, headers=auth_headers(token))
    resp = client.get("/listings/")
    titles = [l["title"] for l in resp.json()]
    assert "Soon Paused" not in titles


# ── DELETE /listings/{id} ─────────────────────────────────────────────────────

def test_delete_listing_owner(client, db):
    owner = create_user(db, "deleter@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "deleter@example.com")
    resp = client.delete(f"/listings/{listing.id}", headers=auth_headers(token))
    assert resp.status_code == 200
    # Verify it's gone
    resp2 = client.get(f"/listings/{listing.id}")
    assert resp2.status_code == 404


def test_delete_listing_wrong_user(client, db):
    owner = create_user(db, "delowner@example.com")
    other = create_user(db, "delintr@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "delintr@example.com")
    resp = client.delete(f"/listings/{listing.id}", headers=auth_headers(token))
    assert resp.status_code == 403


def test_delete_listing_unauthenticated(client, db):
    owner = create_user(db, "delunauth@example.com")
    listing = make_listing(db, owner.id)
    resp = client.delete(f"/listings/{listing.id}")
    assert resp.status_code == 401


# ── POST /listings/{id}/upload-image ─────────────────────────────────────────

def test_upload_image_owner(client, db, mock_cloudinary):
    owner = create_user(db, "imgowner@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "imgowner@example.com")
    fake_file = io.BytesIO(b"fake image content")
    resp = client.post(
        f"/listings/{listing.id}/upload-image",
        files={"file": ("test.jpg", fake_file, "image/jpeg")},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    assert "https://res.cloudinary.com/test" in resp.json()["image_urls"][0]


def test_upload_image_wrong_user(client, db, mock_cloudinary):
    owner = create_user(db, "imgreal@example.com")
    other = create_user(db, "imgintr@example.com")
    listing = make_listing(db, owner.id)
    token = get_auth_token(client, "imgintr@example.com")
    fake_file = io.BytesIO(b"fake image content")
    resp = client.post(
        f"/listings/{listing.id}/upload-image",
        files={"file": ("test.jpg", fake_file, "image/jpeg")},
        headers=auth_headers(token),
    )
    assert resp.status_code == 403
    mock_cloudinary.assert_not_called()


def test_upload_image_unauthenticated(client, db):
    owner = create_user(db, "imgunauth@example.com")
    listing = make_listing(db, owner.id)
    fake_file = io.BytesIO(b"fake image content")
    resp = client.post(
        f"/listings/{listing.id}/upload-image",
        files={"file": ("test.jpg", fake_file, "image/jpeg")},
    )
    assert resp.status_code == 401
