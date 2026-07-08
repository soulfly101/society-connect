from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


# Base — shared fields across all user schemas
class UserBase(BaseModel):
    name: str
    email: EmailStr
    location: Optional[str] = None
    bio: Optional[str] = None
    phone: Optional[str] = None


# Used when registering — includes password
class UserCreate(UserBase):
    password: str = Field(..., min_length=8)


# Used when updating profile
class UserUpdate(BaseModel):
    name: Optional[str] = None
    location: Optional[str] = None
    bio: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None


# Used when returning user data — never exposes password
class UserResponse(UserBase):
    id: int
    avatar_url: Optional[str] = None
    verified: bool
    is_admin: bool = False
    email_verified: bool = False
    created_at: datetime

    class Config:
        from_attributes = True