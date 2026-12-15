TRACE - Credit Card Fraud Detection

TRACE is a full-stack web app that screens credit card transactions and estimates the probability that each one is fraudulent. It combines an XGBoost model, a FastAPI backend, and a React dashboard with dark and light modes.

Features
Single transaction analysis: enter one transaction and get an animated fraud-risk gauge, a verdict (Fraud / Legitimate), and the top factors behind the decision.
CSV batch analysis: upload a file and get totals, fraud rate, a risk distribution chart, and a sortable, filterable results table you can export.
Demo mode: one click loads the bundled sample file and analyzes it.
Live API status: the dashboard checks the backend health in real time.
Dark / light theme and a responsive layout.
Tech stack
Layer	Tools
Model	XGBoost, scikit-learn (RobustScaler), joblib
Backend	Python, FastAPI, Uvicorn, pandas
Frontend	React, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide
The model
Dataset: the public Kaggle credit card fraud dataset.
Input: 30 features - Time, V1 to V28, and Amount.
V1 to V28 are PCA-transformed (anonymized) features, so they cannot be derived from Time and Amount alone.
Time and Amount are scaled with a RobustScaler before prediction.
Output: a fraud probability between 0 and 1 and a class (Fraud / Legitimate).
Decision factors come from XGBoost's built-in feature contributions (the same idea as SHAP). A positive value pushes the result toward Fraud, a negative one toward Legitimate.
Project structure
Fraud-Detection/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app and CORS
│   │   ├── routes/prediction.py     # API endpoints
│   │   └── services/model_service.py# model loading, prediction, explanation
│   ├── models/
│   │   ├── fraud_xgb.json           # trained XGBoost model
│   │   └── preprocessing.joblib     # scaler and feature list
│   └── requirements.txt
└── frontend/
    ├── public/samples/TRACE_Sample_Transactions.csv
    └── src/ (App.jsx, index.css, main.jsx)
Run locally
1. Backend
bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

The API runs at http://localhost:8000 and the interactive docs at http://localhost:8000/docs.

2. Frontend
bash
cd frontend
npm install
npm run dev

Open http://localhost:5173.

API
Method	Endpoint	Description
GET	/health	Service health check
POST	/api/predict	Upload a CSV (file) and get predictions for every row
POST	/api/predict-single	Send one transaction as JSON and get a prediction

CSV format: columns Time, V1 ... V28, Amount. An optional Class column is ignored. A ready-made sample with 100 transactions is in frontend/public/samples/.

Example response (/api/predict-single):

json
{
  "prediction": "Fraud",
  "fraud_probability": 0.87,
  "reasons": [
    { "feature": "V14", "value": -5.2, "impact": 1.91 }
  ]
}
Configuration
Variable	Where	Purpose
VITE_API_URL	frontend (build time)	Backend URL. Defaults to http://localhost:8000
FRONTEND_URL	backend	Deployed frontend URL, allowed by CORS
Deployment

The backend runs as a web service and the frontend as a static site (for example on Render). Set VITE_API_URL on the frontend and FRONTEND_URL on the backend. Free instances may sleep after inactivity, so the first request can take a moment.

Disclaimer

This project is for educational purposes. Do not use it for real financial decisions.

Team

Add your team members' names here.