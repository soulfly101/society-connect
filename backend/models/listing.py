from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy import JSON
from sqlalchemy.sql import func
from database import Base

class Listing(Base):
    __tablename__ = "listings"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(String, nullable=False)
    type = Column(Enum("job", "skill", "rental", "sale", name="listing_type"), nullable=False)
    price = Column(Float, nullable=True)
    price_type = Column(Enum("fixed", "hourly", "daily", "negotiable", name="price_type"), nullable=True)
    location = Column(String, nullable=True)
    image_urls = Column(JSON, default=[])
    video_urls = Column(JSON, default=[])
    extra_data = Column(JSON, default={})
    status = Column(Enum("active", "paused", "closed", name="listing_status"), default="active")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Foreign key — links each listing to a user
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Relationships
    owner = relationship("User", back_populates="listings")
    reviews = relationship("Review", back_populates="listing")