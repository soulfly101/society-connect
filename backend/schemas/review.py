from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class ReviewCreate(BaseModel):
    rating: float = Field(..., ge=1, le=5)
    comment: Optional[str] = None
    reviewee_id: int
    listing_id: int


class ReviewResponse(BaseModel):
    id: int
    rating: float
    comment: Optional[str]
    reviewer_id: int
    reviewee_id: int
    listing_id: int
    created_at: datetime

    class Config:
        from_attributes = True
