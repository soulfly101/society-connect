from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from database import get_db
from models.saved import SavedListing
from models.listing import Listing
from utils.auth import get_current_user
from models.user import User

router = APIRouter(prefix="/saved", tags=["saved"])


@router.get("/")
def get_saved_listings(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    saved = (
        db.query(SavedListing)
        .filter(SavedListing.user_id == current_user.id)
        .order_by(SavedListing.created_at.desc())
        .all()
    )
    listing_ids = [s.listing_id for s in saved]
    listings = db.query(Listing).filter(Listing.id.in_(listing_ids)).all()
    listing_map = {l.id: l for l in listings}
    result = []
    for s in saved:
        l = listing_map.get(s.listing_id)
        if l:
            result.append({
                "id": l.id,
                "title": l.title,
                "description": l.description,
                "type": l.type,
                "price": l.price,
                "price_type": l.price_type,
                "location": l.location,
                "image_urls": l.image_urls,
                "status": l.status,
                "user_id": l.user_id,
                "created_at": l.created_at,
            })
    return result


@router.get("/ids")
def get_saved_ids(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    saved = db.query(SavedListing.listing_id).filter(SavedListing.user_id == current_user.id).all()
    return [s.listing_id for s in saved]


@router.post("/{listing_id}")
def save_listing(listing_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    listing = db.query(Listing).filter(Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    saved = SavedListing(user_id=current_user.id, listing_id=listing_id)
    db.add(saved)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Already saved")
    return {"saved": True}


@router.delete("/{listing_id}")
def unsave_listing(listing_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    saved = db.query(SavedListing).filter(
        SavedListing.user_id == current_user.id,
        SavedListing.listing_id == listing_id,
    ).first()
    if not saved:
        raise HTTPException(status_code=404, detail="Not saved")
    db.delete(saved)
    db.commit()
    return {"saved": False}
