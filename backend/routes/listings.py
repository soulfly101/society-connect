from fastapi import APIRouter, Depends
from fastapi import APIRouter, Depends, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
from schemas.listing import ListingCreate, ListingUpdate, ListingResponse
from services import listing_service
from utils.auth import get_current_user
from models.user import User

router = APIRouter(prefix="/listings", tags=["Listings"])


@router.post("/", response_model=ListingResponse)
def create_listing(
    data: ListingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new listing — requires login"""
    return listing_service.create_listing(db, data, current_user.id)


@router.get("/", response_model=List[ListingResponse])
def get_listings(
    skip: int = 0,
    limit: int = 20,
    type: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Get all listings — optionally filter by type or search query"""
    if type:
        return listing_service.get_listings_by_type(db, type, skip, limit)
    return listing_service.get_all_listings(db, skip, limit, search)


@router.get("/my-listings", response_model=List[ListingResponse])
def get_my_listings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all listings belonging to the logged in user"""
    return listing_service.get_user_listings(db, current_user.id)


@router.get("/{listing_id}", response_model=ListingResponse)
def get_listing(listing_id: int, db: Session = Depends(get_db)):
    """Get a single listing by ID"""
    return listing_service.get_listing_by_id(db, listing_id)


@router.put("/{listing_id}", response_model=ListingResponse)
def update_listing(
    listing_id: int,
    data: ListingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a listing — only the owner can do this"""
    return listing_service.update_listing(db, listing_id, data, current_user.id)


@router.delete("/{listing_id}")
def delete_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a listing — only the owner can do this"""
    return listing_service.delete_listing(db, listing_id, current_user.id)
@router.post("/{listing_id}/upload-image", response_model=ListingResponse)
def upload_listing_image(
    listing_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload an image for a listing — only the owner can do this"""
    from utils.storage import upload_image

    # Get the listing and verify ownership
    listing = listing_service.get_listing_by_id(db, listing_id)
    if listing.user_id != current_user.id:
        from fastapi import HTTPException, status
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only upload images to your own listings"
        )

    # Upload to Cloudinary
    url = upload_image(file.file)

    # Add URL to the listing's image_urls list
    current_urls = listing.image_urls or []
    listing.image_urls = current_urls + [url]

    db.commit()
    db.refresh(listing)
    return listing


@router.post("/{listing_id}/upload-video", response_model=ListingResponse)
def upload_listing_video(
    listing_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload a video for a listing — only the owner can do this"""
    from fastapi import HTTPException, status
    import os
    from utils.storage import (
        upload_video,
        ALLOWED_VIDEO_EXTENSIONS,
        ALLOWED_VIDEO_CONTENT_TYPES,
        MAX_VIDEO_SIZE_BYTES,
    )

    # Get the listing and verify ownership
    listing = listing_service.get_listing_by_id(db, listing_id)
    if listing.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only upload videos to your own listings"
        )

    # Enforce max 3 videos per listing (server-side, authoritative)
    current_urls = listing.video_urls or []
    if len(current_urls) >= 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You can only upload up to 3 videos per listing"
        )

    # Validate extension
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Video must be one of: mp4, mov, webm"
        )

    # Validate content-type (defense in depth alongside extension check)
    if file.content_type not in ALLOWED_VIDEO_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Video must be one of: mp4, mov, webm"
        )

    # Validate size
    if file.size is not None and file.size > MAX_VIDEO_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Video must be 25MB or smaller"
        )

    # Upload to Cloudinary
    url = upload_video(file.file)

    # Add URL to the listing's video_urls list
    listing.video_urls = current_urls + [url]

    db.commit()
    db.refresh(listing)
    return listing