from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from datetime import date
from typing import List, Optional
from pydantic import BaseModel
from database import get_db
from models.booking import Booking, UnavailableDate
from models.listing import Listing
from models.user import User
from models.message import Message
from utils.auth import get_current_user

router = APIRouter(prefix="/bookings", tags=["bookings"])


class BookingCreate(BaseModel):
    listing_id: int
    start_date: date
    end_date: date
    message: Optional[str] = None


class AvailabilityUpdate(BaseModel):
    dates: List[str]


# ── Availability ──────────────────────────────────────────────

@router.get("/availability/{listing_id}")
def get_availability(listing_id: int, db: Session = Depends(get_db)):
    rows = db.query(UnavailableDate).filter(UnavailableDate.listing_id == listing_id).all()
    return [str(r.date) for r in rows]


@router.post("/availability/{listing_id}")
def add_unavailable_dates(
    listing_id: int,
    body: AvailabilityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    listing = db.query(Listing).filter(Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    if listing.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your listing")
    added = []
    for d in body.dates:
        try:
            parsed = date.fromisoformat(d)
            nested = db.begin_nested()
            db.add(UnavailableDate(listing_id=listing_id, date=parsed))
            db.flush()
            added.append(d)
        except ValueError:
            nested.rollback()
        except IntegrityError:
            nested.rollback()
    db.commit()
    return {"added": added}


@router.delete("/availability/{listing_id}/{date_str}")
def remove_unavailable_date(
    listing_id: int,
    date_str: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    listing = db.query(Listing).filter(Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    if listing.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your listing")
    try:
        parsed = date.fromisoformat(date_str)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    row = db.query(UnavailableDate).filter(
        UnavailableDate.listing_id == listing_id,
        UnavailableDate.date == parsed,
    ).first()
    if row:
        db.delete(row)
        db.commit()
    return {"removed": date_str}


# ── Bookings ──────────────────────────────────────────────────

@router.post("/")
def create_booking(
    body: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    listing = db.query(Listing).filter(Listing.id == body.listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    if listing.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot book your own listing")
    if body.end_date < body.start_date:
        raise HTTPException(status_code=400, detail="End date must be after start date")
    booking = Booking(
        listing_id=body.listing_id,
        requester_id=current_user.id,
        owner_id=listing.user_id,
        start_date=body.start_date,
        end_date=body.end_date,
        message=body.message,
        status="pending",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _booking_dict(booking, db)


@router.get("/my-requests")
def my_requests(skip: int = 0, limit: int = 20, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = db.query(Booking).filter(Booking.requester_id == current_user.id).order_by(Booking.created_at.desc()).offset(skip).limit(limit).all()
    return [_booking_dict(r, db) for r in rows]


@router.get("/my-listings")
def my_listing_bookings(skip: int = 0, limit: int = 20, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = db.query(Booking).filter(Booking.owner_id == current_user.id).order_by(Booking.created_at.desc()).offset(skip).limit(limit).all()
    return [_booking_dict(r, db) for r in rows]


@router.put("/{booking_id}/confirm")
def confirm_booking(booking_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    booking = _get_booking(booking_id, db)
    if booking.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your listing")
    if booking.status != "pending":
        raise HTTPException(status_code=400, detail="Booking is not pending")
    booking.status = "confirmed"
    listing = db.query(Listing).filter(Listing.id == booking.listing_id).first()
    notification = Message(
        sender_id=booking.owner_id,
        receiver_id=booking.requester_id,
        listing_id=booking.listing_id,
        body=f"✅ Your booking for \"{listing.title if listing else 'the listing'}\" from {booking.start_date} to {booking.end_date} has been confirmed!",
    )
    db.add(notification)
    db.commit()
    return _booking_dict(booking, db)


@router.put("/{booking_id}/reject")
def reject_booking(booking_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    booking = _get_booking(booking_id, db)
    if booking.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your listing")
    if booking.status != "pending":
        raise HTTPException(status_code=400, detail="Booking is not pending")
    booking.status = "rejected"
    listing = db.query(Listing).filter(Listing.id == booking.listing_id).first()
    notification = Message(
        sender_id=booking.owner_id,
        receiver_id=booking.requester_id,
        listing_id=booking.listing_id,
        body=f"Sorry, your booking request for \"{listing.title if listing else 'the listing'}\" from {booking.start_date} to {booking.end_date} was not approved.",
    )
    db.add(notification)
    db.commit()
    return _booking_dict(booking, db)


@router.put("/{booking_id}/cancel")
def cancel_booking(booking_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    booking = _get_booking(booking_id, db)
    if booking.requester_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your booking")
    if booking.status not in ("pending", "confirmed"):
        raise HTTPException(status_code=400, detail="Cannot cancel this booking")
    booking.status = "cancelled"
    db.commit()
    return _booking_dict(booking, db)


# ── Helpers ───────────────────────────────────────────────────

def _get_booking(booking_id: int, db: Session) -> Booking:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    return booking


def _booking_dict(booking: Booking, db: Session) -> dict:
    listing = db.query(Listing).filter(Listing.id == booking.listing_id).first()
    requester = db.query(User).filter(User.id == booking.requester_id).first()
    return {
        "id": booking.id,
        "listing_id": booking.listing_id,
        "listing_title": listing.title if listing else "Deleted listing",
        "requester_id": booking.requester_id,
        "requester_name": requester.name if requester else "Unknown",
        "owner_id": booking.owner_id,
        "start_date": str(booking.start_date),
        "end_date": str(booking.end_date),
        "message": booking.message,
        "status": booking.status,
        "created_at": booking.created_at,
    }
