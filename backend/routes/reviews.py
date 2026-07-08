from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from schemas.review import ReviewCreate, ReviewResponse
from services import review_service
from utils.auth import get_current_user
from models.user import User

router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.post("/", response_model=ReviewResponse)
def create_review(
    data: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Submit a review for a listing"""
    return review_service.create_review(db, data, current_user.id)


@router.get("/listing/{listing_id}", response_model=List[ReviewResponse])
def get_listing_reviews(listing_id: int, skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    """Get all reviews for a specific listing"""
    return review_service.get_listing_reviews(db, listing_id, skip, limit)


@router.get("/user/{user_id}", response_model=List[ReviewResponse])
def get_user_reviews(user_id: int, skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    """Get all reviews received by a user"""
    return review_service.get_user_reviews(db, user_id, skip, limit)
