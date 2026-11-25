from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
from pathlib import Path

from .database import engine, Base, SessionLocal, apply_sqlite_migrations
from .models import *
from .seeds import init_db_seeds
from .routers import auth_router, experiment_router, admin_router, analysis_router

# Initialize database schema
Base.metadata.create_all(bind=engine)
apply_sqlite_migrations()

# Seed initial data (default admin and 9 default neuromarketing ads)
db = SessionLocal()
try:
    init_db_seeds(db)
finally:
    db.close()

app = FastAPI(
    title="Webcam Eye-Tracking API",
    description="API for Academic Neuromarketing Video Eye-Tracking & Survey Platform",
    version="0.2.0"
)

# CORS setup
origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth_router.router)
app.include_router(experiment_router.router)
app.include_router(admin_router.router)
app.include_router(analysis_router.router)

# Reklam videoları yalnızca yerel uygulamada yayınlanır. Ham webcam görüntüsü
# hiçbir zaman bu klasöre veya başka bir uç noktaya yazılmaz.
VIDEO_DIR = Path(__file__).resolve().parent.parent / "data" / "videos"
VIDEO_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/data/videos", StaticFiles(directory=VIDEO_DIR), name="experiment-videos")

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "Webcam Eye-Tracking API",
        "version": "0.2.0"
    }

@app.get("/api/health")
def health_check():
    return {
        "healthy": True,
        "mode": os.getenv("ENV", "development"),
        "database": "sqlite"
    }
