from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from models.review import Review
from schemas.review import ReviewCreate


def create_review(db: Session, data: ReviewCreate, reviewer_id: int) -> Review:
    if data.reviewee_id == reviewer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot review yourself"
        )
    existing = db.query(Review).filter(
        Review.reviewer_id == reviewer_id,
        Review.listing_id == data.listing_id
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already reviewed this listing"
        )
    review = Review(
        rating=data.rating,
        comment=data.comment,
        reviewer_id=reviewer_id,
        reviewee_id=data.reviewee_id,
        listing_id=data.listing_id
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return review


def get_listing_reviews(db: Session, listing_id: int, skip: int = 0, limit: int = 20) -> list:
    return db.query(Review).filter(Review.listing_id == listing_id).offset(skip).limit(limit).all()


def get_user_reviews(db: Session, user_id: int, skip: int = 0, limit: int = 20) -> list:
    return db.query(Review).filter(Review.reviewee_id == user_id).offset(skip).limit(limit).all()
