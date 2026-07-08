"""Tests for all /admin endpoints"""
from tests.conftest import create_user, get_auth_token, auth_headers, make_listing
from models.listing import Listing


# ── Helpers ───────────────────────────────────────────────────────────────────

def _admin_token(client, db, email="admin@example.com"):
    user = create_user(db, email, name="Admin", is_admin=True)
    return get_auth_token(client, email), user


def _regular_token(client, db, email="regular@example.com"):
    create_user(db, email, name="Regular")
    return get_auth_token(client, email)


# ── Cross-cutting auth guards (spot-check on stats endpoint) ──────────────────

def test_admin_endpoints_require_admin_role(client, db):
    token = _regular_token(client, db, "notadmin_guard@example.com")
    resp = client.get("/admin/stats", headers=auth_headers(token))
    assert resp.status_code == 403


def test_admin_endpoints_require_auth(client):
    resp = client.get("/admin/stats")
    assert resp.status_code == 401


# ── GET /admin/stats ──────────────────────────────────────────────────────────

def test_admin_stats(client, db):
    token, admin = _admin_token(client, db, "statsadmin@example.com")
    owner = create_user(db, "statsowner@example.com")
    make_listing(db, owner.id, listing_type="job", status="active")
    make_listing(db, owner.id, listing_type="rental", status="paused")
    resp = client.get("/admin/stats", headers=auth_headers(token))
    assert resp.status_code == 200
    data = resp.json()
    assert "total_users" in data
    assert "total_listings" in data
    assert "active_listings" in data
    assert "total_reviews" in data
    assert "listings_by_type" in data
    assert set(data["listings_by_type"].keys()) == {"job", "skill", "rental", "sale"}
    assert data["total_listings"] >= 2
    assert data["active_listings"] >= 1


# ── GET /admin/users ──────────────────────────────────────────────────────────

def test_admin_list_users(client, db):
    token, _ = _admin_token(client, db, "listusersadmin@example.com")
    create_user(db, "listeduser@example.com")
    resp = client.get("/admin/users", headers=auth_headers(token))
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
    assert len(data) >= 1
    assert "listing_count" in data[0]


def test_admin_list_users_listing_count_accurate(client, db):
    token, _ = _admin_token(client, db, "lccountadmin@example.com")
    owner = create_user(db, "lcowner@example.com")
    make_listing(db, owner.id)
    make_listing(db, owner.id)
    resp = client.get("/admin/users", headers=auth_headers(token))
    user_entry = next((u for u in resp.json() if u["email"] == "lcowner@example.com"), None)
    assert user_entry is not None
    assert user_entry["listing_count"] == 2


# ── DELETE /admin/users/{id} ─────────────────────────────────────────────────

def test_admin_delete_user(client, db):
    token, _ = _admin_token(client, db, "deluseradmin@example.com")
    target = create_user(db, "deletetarget@example.com")
    make_listing(db, target.id)
    resp = client.delete(f"/admin/users/{target.id}", headers=auth_headers(token))
    assert resp.status_code == 200
    # Cascade — listing should also be gone
    listing_count = db.query(Listing).filter(Listing.user_id == target.id).count()
    assert listing_count == 0


def test_admin_cannot_delete_self(client, db):
    token, admin = _admin_token(client, db, "selfdeladmin@example.com")
    resp = client.delete(f"/admin/users/{admin.id}", headers=auth_headers(token))
    assert resp.status_code == 400
    assert "own account" in resp.json()["detail"].lower()


def test_admin_delete_user_not_found(client, db):
    token, _ = _admin_token(client, db, "delnfoundadmin@example.com")
    resp = client.delete("/admin/users/99999", headers=auth_headers(token))
    assert resp.status_code == 404


def test_admin_delete_user_requires_admin(client, db):
    token = _regular_token(client, db, "delusrnotadmin@example.com")
    resp = client.delete("/admin/users/1", headers=auth_headers(token))
    assert resp.status_code == 403


# ── PUT /admin/users/{id}/verify ─────────────────────────────────────────────

def test_admin_toggle_verify(client, db):
    token, _ = _admin_token(client, db, "veriadmin@example.com")
    user = create_user(db, "veritarget@example.com")
    assert user.verified is False
    resp1 = client.put(f"/admin/users/{user.id}/verify", headers=auth_headers(token))
    assert resp1.json()["verified"] is True
    resp2 = client.put(f"/admin/users/{user.id}/verify", headers=auth_headers(token))
    assert resp2.json()["verified"] is False


def test_admin_verify_not_found(client, db):
    token, _ = _admin_token(client, db, "verinfadmin@example.com")
    resp = client.put("/admin/users/99999/verify", headers=auth_headers(token))
    assert resp.status_code == 404


def test_admin_verify_requires_admin(client, db):
    token = _regular_token(client, db, "verinotadmin@example.com")
    resp = client.put("/admin/users/1/verify", headers=auth_headers(token))
    assert resp.status_code == 403


# ── PUT /admin/users/{id}/make-admin ─────────────────────────────────────────

def test_admin_toggle_make_admin(client, db):
    token, _ = _admin_token(client, db, "makeadminadmin@example.com")
    user = create_user(db, "makeadmintarget@example.com")
    resp1 = client.put(f"/admin/users/{user.id}/make-admin", headers=auth_headers(token))
    assert resp1.json()["is_admin"] is True
    resp2 = client.put(f"/admin/users/{user.id}/make-admin", headers=auth_headers(token))
    assert resp2.json()["is_admin"] is False


def test_admin_cannot_toggle_own_admin(client, db):
    token, admin = _admin_token(client, db, "selftogadmin@example.com")
    resp = client.put(f"/admin/users/{admin.id}/make-admin", headers=auth_headers(token))
    assert resp.status_code == 400
    assert "own admin" in resp.json()["detail"].lower()


def test_admin_make_admin_not_found(client, db):
    token, _ = _admin_token(client, db, "makeadminnf@example.com")
    resp = client.put("/admin/users/99999/make-admin", headers=auth_headers(token))
    assert resp.status_code == 404


# ── GET /admin/listings ───────────────────────────────────────────────────────

def test_admin_list_all_listings(client, db):
    token, _ = _admin_token(client, db, "alllistadmin@example.com")
    owner = create_user(db, "alllistowner@example.com")
    make_listing(db, owner.id, status="paused", title="Paused Listing")
    make_listing(db, owner.id, status="active", title="Active Listing")
    resp = client.get("/admin/listings", headers=auth_headers(token))
    assert resp.status_code == 200
    titles = [l["title"] for l in resp.json()]
    assert "Paused Listing" in titles
    assert "Active Listing" in titles


def test_admin_list_listings_includes_owner_name(client, db):
    token, _ = _admin_token(client, db, "ownernameadmin@example.com")
    owner = create_user(db, "ownernameowner@example.com", name="Named Owner")
    make_listing(db, owner.id, title="Named Owner Listing")
    resp = client.get("/admin/listings", headers=auth_headers(token))
    entry = next((l for l in resp.json() if l["title"] == "Named Owner Listing"), None)
    assert entry is not None
    assert entry["owner_name"] == "Named Owner"


def test_admin_list_listings_requires_admin(client, db):
    token = _regular_token(client, db, "listlistnotadmin@example.com")
    resp = client.get("/admin/listings", headers=auth_headers(token))
    assert resp.status_code == 403


# ── DELETE /admin/listings/{id} ───────────────────────────────────────────────

def test_admin_delete_listing(client, db):
    token, _ = _admin_token(client, db, "dellistadmin@example.com")
    owner = create_user(db, "dellistowner@example.com")
    listing = make_listing(db, owner.id)
    resp = client.delete(f"/admin/listings/{listing.id}", headers=auth_headers(token))
    assert resp.status_code == 200
    resp2 = client.get(f"/listings/{listing.id}")
    assert resp2.status_code == 404


def test_admin_delete_listing_not_found(client, db):
    token, _ = _admin_token(client, db, "dellistnfadmin@example.com")
    resp = client.delete("/admin/listings/99999", headers=auth_headers(token))
    assert resp.status_code == 404


def test_admin_delete_listing_requires_admin(client, db):
    token = _regular_token(client, db, "dellistnotadmin@example.com")
    resp = client.delete("/admin/listings/1", headers=auth_headers(token))
    assert resp.status_code == 403


# ── PUT /admin/listings/{id}/status ──────────────────────────────────────────

def test_admin_change_listing_status(client, db):
    token, _ = _admin_token(client, db, "statusadmin@example.com")
    owner = create_user(db, "statusowner@example.com")
    listing = make_listing(db, owner.id, status="active")
    resp = client.put(
        f"/admin/listings/{listing.id}/status",
        json={"status": "paused"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "paused"


def test_admin_change_listing_status_invalid(client, db):
    token, _ = _admin_token(client, db, "invalstatsadmin@example.com")
    owner = create_user(db, "invalstatsowner@example.com")
    listing = make_listing(db, owner.id)
    resp = client.put(
        f"/admin/listings/{listing.id}/status",
        json={"status": "banned"},
        headers=auth_headers(token),
    )
    assert resp.status_code == 400
    assert "invalid status" in resp.json()["detail"].lower()


def test_admin_change_listing_status_not_found(client, db):
    token, _ = _admin_token(client, db, "statusnfadmin@example.com")
    resp = client.put("/admin/listings/99999/status", json={"status": "closed"}, headers=auth_headers(token))
    assert resp.status_code == 404


def test_admin_change_listing_status_requires_admin(client, db):
    token = _regular_token(client, db, "statusnotadmin@example.com")
    resp = client.put("/admin/listings/1/status", json={"status": "closed"}, headers=auth_headers(token))
    assert resp.status_code == 403
