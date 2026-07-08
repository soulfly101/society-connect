from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from pydantic import BaseModel
from database import get_db
from models.user import User
from models.listing import Listing
from models.review import Review
from utils.auth import get_admin_user

router = APIRouter(prefix="/admin", tags=["admin"])


class AdminUserItem(BaseModel):
    id: int
    name: str
    email: str
    verified: bool
    is_admin: bool
    listing_count: int
    created_at: datetime

    class Config:
        from_attributes = True


class StatusUpdate(BaseModel):
    status: str


@router.get("/stats")
def get_stats(db: Session = Depends(get_db), _: User = Depends(get_admin_user)):
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    return {
        "total_users": db.query(User).count(),
        "new_users_30d": db.query(User).filter(User.created_at >= cutoff).count(),
        "total_listings": db.query(Listing).count(),
        "active_listings": db.query(Listing).filter(Listing.status == "active").count(),
        "total_reviews": db.query(Review).count(),
        "listings_by_type": {
            t: db.query(Listing).filter(Listing.type == t).count()
            for t in ["job", "skill", "rental", "sale"]
        },
    }


@router.get("/users")
def list_users(db: Session = Depends(get_db), _: User = Depends(get_admin_user)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "verified": u.verified,
            "is_admin": u.is_admin,
            "listing_count": len(u.listings),
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), admin: User = Depends(get_admin_user)):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    return {"ok": True}


@router.put("/users/{user_id}/verify")
def toggle_verify(user_id: int, db: Session = Depends(get_db), _: User = Depends(get_admin_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.verified = not user.verified
    db.commit()
    return {"verified": user.verified}


@router.put("/users/{user_id}/make-admin")
def toggle_admin(user_id: int, db: Session = Depends(get_db), admin: User = Depends(get_admin_user)):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot change your own admin status")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_admin = not user.is_admin
    db.commit()
    return {"is_admin": user.is_admin}


@router.get("/listings")
def list_all_listings(db: Session = Depends(get_db), _: User = Depends(get_admin_user)):
    listings = db.query(Listing).order_by(Listing.created_at.desc()).all()
    return [
        {
            "id": l.id,
            "title": l.title,
            "type": l.type,
            "status": l.status,
            "location": l.location,
            "price": l.price,
            "user_id": l.user_id,
            "owner_name": l.owner.name if l.owner else "Unknown",
            "created_at": l.created_at,
        }
        for l in listings
    ]


@router.delete("/listings/{listing_id}")
def delete_listing_admin(listing_id: int, db: Session = Depends(get_db), _: User = Depends(get_admin_user)):
    listing = db.query(Listing).filter(Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    db.delete(listing)
    db.commit()
    return {"ok": True}


@router.put("/listings/{listing_id}/status")
def update_listing_status(
    listing_id: int,
    body: StatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    if body.status not in ("active", "paused", "closed"):
        raise HTTPException(status_code=400, detail="Invalid status")
    listing = db.query(Listing).filter(Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    listing.status = body.status
    db.commit()
    return {"status": listing.status}
