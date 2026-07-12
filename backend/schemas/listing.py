from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ListingBase(BaseModel):
    title: str
    description: str
    type: str
    price: Optional[float] = None
    price_type: Optional[str] = None
    location: Optional[str] = None


class ListingCreate(ListingBase):
    extra_data: Optional[dict] = {}


class ListingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    price_type: Optional[str] = None
    location: Optional[str] = None
    status: Optional[str] = None
    extra_data: Optional[dict] = None


class ListingResponse(ListingBase):
    id: int
    status: str
    image_urls: Optional[List[str]] = []
    video_urls: Optional[List[str]] = []
    extra_data: Optional[dict] = {}
    user_id: int
    created_at: datetime

    class Config:
        from_attributes = True