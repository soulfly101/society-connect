from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from pydantic import BaseModel
from database import get_db
from models.message import Message
from models.user import User
from models.listing import Listing
from utils.auth import get_current_user
import asyncio

router = APIRouter(prefix="/messages", tags=["messages"])


class MessageCreate(BaseModel):
    receiver_id: int
    listing_id: int
    body: str


@router.post("/")
def send_message(
    body: MessageCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if body.receiver_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot message yourself")
    msg = Message(
        sender_id=current_user.id,
        receiver_id=body.receiver_id,
        listing_id=body.listing_id,
        body=body.body,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    msg_data = _msg_dict(msg, db)
    background_tasks.add_task(_broadcast_message, body.receiver_id, msg_data)
    return msg_data


def _broadcast_message(receiver_id: int, msg_data: dict) -> None:
    from routes.ws import manager
    asyncio.run(manager.send_to_user(receiver_id, msg_data))


@router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    count = db.query(Message).filter(
        Message.receiver_id == current_user.id,
        Message.read == False,
    ).count()
    return {"count": count}


@router.get("/conversations")
def get_conversations(skip: int = 0, limit: int = 30, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    msgs = (
        db.query(Message)
        .filter(or_(Message.sender_id == current_user.id, Message.receiver_id == current_user.id))
        .order_by(Message.created_at.desc())
        .all()
    )
    seen: dict = {}
    for msg in msgs:
        other_id = msg.receiver_id if msg.sender_id == current_user.id else msg.sender_id
        key = (min(current_user.id, other_id), max(current_user.id, other_id), msg.listing_id)
        if key not in seen:
            other = db.query(User).filter(User.id == other_id).first()
            listing = db.query(Listing).filter(Listing.id == msg.listing_id).first()
            unread = db.query(Message).filter(
                Message.sender_id == other_id,
                Message.receiver_id == current_user.id,
                Message.listing_id == msg.listing_id,
                Message.read == False,
            ).count()
            seen[key] = {
                "other_user_id": other_id,
                "other_user_name": other.name if other else "Unknown",
                "listing_id": msg.listing_id,
                "listing_title": listing.title if listing else "Deleted listing",
                "last_message": msg.body,
                "last_message_at": str(msg.created_at),
                "unread_count": unread,
                "is_mine": msg.sender_id == current_user.id,
            }
    return list(seen.values())


@router.get("/thread/{other_user_id}/{listing_id}")
def get_thread(
    other_user_id: int,
    listing_id: int,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    msgs = (
        db.query(Message)
        .filter(
            Message.listing_id == listing_id,
            or_(
                and_(Message.sender_id == current_user.id, Message.receiver_id == other_user_id),
                and_(Message.sender_id == other_user_id, Message.receiver_id == current_user.id),
            ),
        )
        .order_by(Message.created_at.asc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    for msg in msgs:
        if msg.receiver_id == current_user.id and not msg.read:
            msg.read = True
    db.commit()
    return [_msg_dict(m, db) for m in msgs]


def _msg_dict(msg: Message, db: Session) -> dict:
    sender = db.query(User).filter(User.id == msg.sender_id).first()
    return {
        "id": msg.id,
        "body": msg.body,
        "sender_id": msg.sender_id,
        "sender_name": sender.name if sender else "Unknown",
        "receiver_id": msg.receiver_id,
        "listing_id": msg.listing_id,
        "read": msg.read,
        "created_at": str(msg.created_at),
    }
