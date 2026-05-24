import os
import random
import logging
import datetime
from typing import Optional
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
import httpx

from sqlalchemy import create_engine, Column, Integer, String, Boolean, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("quote_app")

# Database Setup
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_PATH = os.path.join(BASE_DIR, "database.db")
DATABASE_URL = f"sqlite:///{DATABASE_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# SQLAlchemy Database Model
class QuoteModel(Base):
    __tablename__ = "quotes"

    id = Column(Integer, primary_key=True, index=True)
    quote_text = Column(String, nullable=False)
    author = Column(String, nullable=False)
    fetched_at = Column(DateTime, default=datetime.datetime.utcnow)
    is_favorite = Column(Boolean, default=False)
    category = Column(String, default="General")

# Create tables
Base.metadata.create_all(bind=engine)

# Pydantic Schemas for Response/Request
class QuoteResponse(BaseModel):
    id: int
    quote_text: str
    author: str
    fetched_at: datetime.datetime
    is_favorite: bool
    category: str

    class Config:
        from_attributes = True

# Fallback quotes in case ZenQuotes is down or rate-limited
FALLBACK_QUOTES = [
    {"q": "The only way to do great work is to love what you do.", "a": "Steve Jobs", "c": "Inspiration"},
    {"q": "Life is what happens when you're busy making other plans.", "a": "John Lennon", "c": "Life"},
    {"q": "The future belongs to those who believe in the beauty of their dreams.", "a": "Eleanor Roosevelt", "c": "Dreams"},
    {"q": "Spread love everywhere you go. Let no one ever come to you without leaving happier.", "a": "Mother Teresa", "c": "Love"},
    {"q": "In the middle of every difficulty lies opportunity.", "a": "Albert Einstein", "c": "Opportunity"},
    {"q": "It is during our darkest moments that we must focus to see the light.", "a": "Aristotle", "c": "Wisdom"},
    {"q": "Do not go where the path may lead, go instead where there is no path and leave a trail.", "a": "Ralph Waldo Emerson", "c": "Courage"},
    {"q": "You miss 100% of the shots you don't take.", "a": "Wayne Gretzky", "c": "Motivation"},
    {"q": "Whether you think you can or you think you can't, you're right.", "a": "Henry Ford", "c": "Mindset"},
    {"q": "The only limit to our realization of tomorrow will be our doubts of today.", "a": "Franklin D. Roosevelt", "c": "Hope"},
    {"q": "Strive not to be a success, but rather to be of value.", "a": "Albert Einstein", "c": "Success"},
    {"q": "Do what you can, with what you have, where you are.", "a": "Theodore Roosevelt", "c": "Action"},
    {"q": "The greatest glory in living lies not in never falling, but in rising every time we fall.", "a": "Nelson Mandela", "c": "Resilience"},
    {"q": "Your time is limited, so don't waste it living someone else's life.", "a": "Steve Jobs", "c": "Life"},
    {"q": "The way to get started is to quit talking and begin doing.", "a": "Walt Disney", "c": "Action"},
    {"q": "If life were predictable it would cease to be life, and be without flavor.", "a": "Eleanor Roosevelt", "c": "Life"},
    {"q": "If you look at what you have in life, you'll always have more.", "a": "Oprah Winfrey", "c": "Gratitude"},
    {"q": "Life is really simple, but we insist on making it complicated.", "a": "Confucius", "c": "Wisdom"},
    {"q": "Believe you can and you're halfway there.", "a": "Theodore Roosevelt", "c": "Inspiration"},
    {"q": "It always seems impossible until it's done.", "a": "Nelson Mandela", "c": "Motivation"},
    {"q": "Happiness is not something ready made. It comes from your own actions.", "a": "Dalai Lama", "c": "Happiness"},
    {"q": "What we think, we become.", "a": "Buddha", "c": "Wisdom"},
    {"q": "Act as if what you do makes a difference. It does.", "a": "William James", "c": "Action"},
    {"q": "Success is not final, failure is not fatal: it is the courage to continue that counts.", "a": "Winston Churchill", "c": "Success"},
    {"q": "You must be the change you wish to see in the world.", "a": "Mahatma Gandhi", "c": "Inspiration"}
]

# FastAPI Initialization
app = FastAPI(
    title="Quote Generator with History API",
    description="Backend API for fetching quotes, managing history, and saving favorites.",
    version="1.0.0"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Open to all origins for frontend-backend separation
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# DB Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# API Routes

@app.get("/api/quote", response_model=QuoteResponse)
async def get_random_quote(db: Session = Depends(get_db)):
    """
    Fetch a random quote from external API (ZenQuotes).
    If the API fails, rate-limits, or times out, fall back to a curated local database.
    Saves the fetched/fallback quote to the local database and returns it.
    """
    quote_text = None
    author = None
    category = "General"

    # Attempt to call ZenQuotes API
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get("https://zenquotes.io/api/random")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    raw_quote = data[0]
                    # Check if ZenQuotes returned a rate limit message
                    # Free tier rate limit message is usually "Too many requests. Please wait 1 second..."
                    # under author "zenquotes.io"
                    temp_quote = raw_quote.get("q", "")
                    temp_author = raw_quote.get("a", "")
                    if "Too many requests" in temp_quote or temp_author.lower() == "zenquotes.io":
                        logger.warning("ZenQuotes rate limit hit. Using fallback quote.")
                    else:
                        quote_text = temp_quote.strip()
                        author = temp_author.strip()
                        logger.info(f"Successfully fetched quote from ZenQuotes: '{quote_text}' by {author}")
            else:
                logger.warning(f"ZenQuotes API returned status code {response.status_code}. Using fallback.")
    except Exception as e:
        logger.error(f"Error calling ZenQuotes API: {e}. Using fallback.")

    # Fallback to local quotes if API call didn't yield a valid quote
    if not quote_text or not author:
        fallback = random.choice(FALLBACK_QUOTES)
        quote_text = fallback["q"]
        author = fallback["a"]
        category = fallback.get("c", "General")
        logger.info(f"Served fallback quote: '{quote_text}' by {author}")

    # Create and store new Quote in DB
    new_quote = QuoteModel(
        quote_text=quote_text,
        author=author,
        fetched_at=datetime.datetime.utcnow(),
        is_favorite=False,
        category=category
    )
    db.add(new_quote)
    db.commit()
    db.refresh(new_quote)

    return new_quote

@app.get("/api/history", response_model=list[QuoteResponse])
def get_quote_history(
    search: Optional[str] = Query(None, description="Search query for quote text or author"),
    favorites_only: bool = Query(False, description="Filter to retrieve only favorite quotes"),
    author: Optional[str] = Query(None, description="Filter quotes by specific author"),
    db: Session = Depends(get_db)
):
    """
    Get all previously fetched quotes from the database, ordered by latest fetched first.
    Includes filtering options for search, favorites_only, and specific author.
    """
    query = db.query(QuoteModel)

    if favorites_only:
        query = query.filter(QuoteModel.is_favorite == True)

    if author:
        query = query.filter(QuoteModel.author.like(f"%{author}%"))

    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (QuoteModel.quote_text.like(search_filter)) | 
            (QuoteModel.author.like(search_filter))
        )

    # Order by fetched_at descending
    results = query.order_by(QuoteModel.fetched_at.desc()).all()
    return results

@app.post("/api/quote/{quote_id}/favorite", response_model=QuoteResponse)
def toggle_favorite(quote_id: int, db: Session = Depends(get_db)):
    """
    Toggle the favorite status of a quote.
    """
    quote = db.query(QuoteModel).filter(QuoteModel.id == quote_id).first()
    if not quote:
        raise HTTPException(status_code=404, detail="Quote not found")
    
    quote.is_favorite = not quote.is_favorite
    db.commit()
    db.refresh(quote)
    return quote

@app.delete("/api/quote/{quote_id}")
def delete_quote(quote_id: int, db: Session = Depends(get_db)):
    """
    Delete a quote from history.
    """
    quote = db.query(QuoteModel).filter(QuoteModel.id == quote_id).first()
    if not quote:
        raise HTTPException(status_code=404, detail="Quote not found")
    
    db.delete(quote)
    db.commit()
    return {"message": f"Quote with ID {quote_id} deleted successfully", "id": quote_id}

# Mount frontend files at / after API routes
frontend_path = os.path.join(os.path.dirname(BASE_DIR), "frontend")
if os.path.exists(frontend_path):
    logger.info(f"Serving static frontend files from: {frontend_path}")
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")
else:
    logger.warning(f"Frontend directory not found at {frontend_path}. Please create it to serve pages.")

# Running helper
if __name__ == "__main__":
    import uvicorn
    # Create tables if not exists
    Base.metadata.create_all(bind=engine)
    logger.info("Starting server on http://localhost:8000")
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
