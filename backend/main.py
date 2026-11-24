from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI(
    title="Webcam Eye-Tracking API",
    description="API for Academic Neuromarketing Video Eye-Tracking & Survey Platform",
    version="0.1.0"
)

# CORS setup for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "Webcam Eye-Tracking API",
        "version": "0.1.0"
    }

@app.get("/api/health")
def health_check():
    return {
        "healthy": True,
        "mode": os.getenv("ENV", "development")
    }
