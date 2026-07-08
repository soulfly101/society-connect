from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from models.listing import Listing
from schemas.listing import ListingCreate, ListingUpdate


def create_listing(db: Session, data: ListingCreate, user_id: int) -> Listing:
    """Creates a new listing for a user"""
    listing = Listing(
        title=data.title,
        description=data.description,
        type=data.type,
        price=data.price,
        price_type=data.price_type,
        location=data.location,
        extra_data=data.extra_data,
        user_id=user_id
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return listing


def get_all_listings(db: Session, skip: int = 0, limit: int = 20, search: str = None) -> list:
    """Returns all active listings, optionally filtered by search query"""
    q = db.query(Listing).filter(Listing.status == "active")
    if search:
        q = q.filter(
            Listing.title.ilike(f"%{search}%") | Listing.description.ilike(f"%{search}%")
        )
    return q.offset(skip).limit(limit).all()


def get_listing_by_id(db: Session, listing_id: int) -> Listing:
    """Returns a single listing by ID"""
    listing = db.query(Listing).filter(Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found"
        )
    return listing


def get_listings_by_type(db: Session, listing_type: str, skip: int = 0, limit: int = 20) -> list:
    """Returns listings filtered by type — job, skill, rental or sale"""
    return db.query(Listing)\
             .filter(Listing.type == listing_type, Listing.status == "active")\
             .offset(skip)\
             .limit(limit)\
             .all()


def get_user_listings(db: Session, user_id: int) -> list:
    """Returns all listings belonging to a specific user"""
    return db.query(Listing).filter(Listing.user_id == user_id).all()


def update_listing(db: Session, listing_id: int, data: ListingUpdate, user_id: int) -> Listing:
    """Updates a listing — only the owner can do this"""
    listing = get_listing_by_id(db, listing_id)

    if listing.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own listings"
        )

    # Only update fields that were actually sent
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(listing, field, value)

    db.commit()
    db.refresh(listing)
    return listing


def delete_listing(db: Session, listing_id: int, user_id: int) -> dict:
    """Deletes a listing — only the owner can do this"""
    listing = get_listing_by_id(db, listing_id)

    if listing.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own listings"
        )

    db.delete(listing)
    db.commit()
    return {"message": "Listing deleted successfully"}