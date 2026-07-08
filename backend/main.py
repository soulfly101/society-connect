from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from utils.limiter import limiter
from routes import auth, listings, users, reviews, admin, saved, bookings, messages
from routes import ws as ws_router
import models
import os

load_dotenv()

app = FastAPI(
    title="Society Connect API",
    description="A platform for sharing jobs, skills and rentals",
    version="1.0.0"
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

_origins_env = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000")
origins = [o.strip() for o in _origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(listings.router)
app.include_router(users.router)
app.include_router(reviews.router)
app.include_router(admin.router)
app.include_router(saved.router)
app.include_router(bookings.router)
app.include_router(messages.router)
app.include_router(ws_router.router)

@app.get("/")
def root():
    return {"message": "Society Connect API is running"}
