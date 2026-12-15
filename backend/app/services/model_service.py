from pathlib import Path

import joblib
import pandas as pd
import xgboost as xgb
from xgboost import XGBClassifier

# Project paths
BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_DIR = BASE_DIR / "models"

# Load preprocessing objects
bundle = joblib.load(MODEL_DIR / "preprocessing.joblib")

scaler = bundle["scaler"]
features = bundle["features"]

# Load trained XGBoost model
model = XGBClassifier()
model.load_model(str(MODEL_DIR / "fraud_xgb.json"))


def _prepare(data: pd.DataFrame) -> pd.DataFrame:
    # Validate and arrange input features
    missing = set(features) - set(data.columns)

    if missing:
        raise ValueError(f"Missing features: {sorted(missing)}")

    data = data[features].copy()

    # Apply the same scaling used during training
    data[["Time", "Amount"]] = scaler.transform(
        data[["Time", "Amount"]]
    )
    return data


def predict_transactions(data: pd.DataFrame):
    data = _prepare(data)

    # Predict fraud class and probability
    predictions = model.predict(data)
    probabilities = model.predict_proba(data)[:, 1]

    return predictions, probabilities


def explain_transaction(raw: pd.DataFrame, top_n: int = 6):
    """Top features pushing ONE transaction toward Fraud (+) or Legitimate (-).
    Uses XGBoost's built-in feature contributions (same idea as SHAP)."""
    raw = raw[features].copy()
    data = _prepare(raw)
    contribs = model.get_booster().predict(
        xgb.DMatrix(data), pred_contribs=True, validate_features=False
    )[0]

    items = [
        {
            "feature": name,
            "value": round(float(raw.iloc[0][name]), 4),
            "impact": round(float(contribs[i]), 4),
        }
        for i, name in enumerate(features)
    ]
    items.sort(key=lambda x: abs(x["impact"]), reverse=True)
    return items[:top_n]
