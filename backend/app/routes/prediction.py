from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd
import io

from app.services.model_service import predict_transactions, explain_transaction

router = APIRouter(prefix="/api", tags=["Prediction"])


@router.post("/predict")
async def predict(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file.")

    try:
        contents = await file.read()
        df = pd.read_csv(io.BytesIO(contents))

        if df.empty:
            raise ValueError("The uploaded CSV file is empty.")

        if "Class" in df.columns:
            df = df.drop(columns=["Class"])

        predictions, probabilities = predict_transactions(df)

        # Original (unscaled) Time and Amount for the results table
        times = df["Time"].tolist()
        amounts = df["Amount"].tolist()

        results = []
        for i, (pred, prob) in enumerate(zip(predictions, probabilities)):
            results.append({
                "transaction": i + 1,
                "time": times[i],
                "amount": amounts[i],
                "prediction": "Fraud" if int(pred) == 1 else "Legitimate",
                "fraud_probability": round(float(prob), 4),
            })

        fraud_count = sum(int(p) == 1 for p in predictions)

        return {
            "total_transactions": len(results),
            "fraud_count": fraud_count,
            "legitimate_count": len(results) - fraud_count,
            "results": results,
        }

    except (ValueError, pd.errors.ParserError, pd.errors.EmptyDataError) as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")


@router.post("/predict-single")
async def predict_single(data: dict[str, float]):
    try:
        if not data:
            raise ValueError("Transaction data cannot be empty.")

        df = pd.DataFrame([data])
        predictions, probabilities = predict_transactions(df)

        try:
            reasons = explain_transaction(df)
        except Exception:
            reasons = []  # never break the prediction because of the explanation

        return {
            "prediction": "Fraud" if int(predictions[0]) == 1 else "Legitimate",
            "fraud_probability": round(float(probabilities[0]), 4),
            "reasons": reasons,
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Single prediction failed: {str(e)}")
