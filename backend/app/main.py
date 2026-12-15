import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes.prediction import router as prediction_router

app = FastAPI(
    title="Fraud Detection API",
    description="AI-powered Credit Card Fraud Detection",
    version="1.0.0"
)

# Allow the React frontend (local + deployed) to communicate with FastAPI
origins = ["http://localhost:5173", os.getenv("FRONTEND_URL", "")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o for o in origins if o],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Fraud Detection API is running!"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


app.include_router(prediction_router)
