"""
Inference & Explainability Module for FraudGuard AI.

Loads the persisted Joblib pipeline once and produces calibrated fraud probabilities,
risk scores (0-100), risk classifications, and SHAP-based local explanations.
"""

from __future__ import annotations

import json
from pathlib import Path
import sys
from typing import Any

import joblib
import numpy as np
import pandas as pd

try:
    import shap
    HAS_SHAP = True
except ImportError:
    HAS_SHAP = False

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ml.preprocessing import (
    FEATURE_DISPLAY_NAMES,
    REQUIRED_RAW_COLUMNS,
    compute_engineered_features,
)


SAVED_MODEL_DIR = Path(__file__).resolve().parent / "saved_model"
PIPELINE_PATH = SAVED_MODEL_DIR / "fraud_pipeline.joblib"
METRICS_PATH = SAVED_MODEL_DIR / "model_metrics.json"


class FraudPredictor:
    """Singleton wrapper around the trained FraudGuard AI preprocessing + ML pipeline."""

    def __init__(self, pipeline_path: Path = PIPELINE_PATH, metrics_path: Path = METRICS_PATH):
        if not pipeline_path.exists():
            raise FileNotFoundError(
                f"Trained model artifact not found at {pipeline_path}. Run `python ml/train.py` first."
            )
        self.artifact: dict[str, Any] = joblib.load(pipeline_path)
        self.preprocessor = self.artifact["preprocessor_pipeline"]
        self.classifier = self.artifact["classifier"]
        self.explainer_estimator = self.artifact["explainer_estimator"]
        self.model_name: str = self.artifact["model_name"]
        self.feature_names: list[str] = self.artifact["feature_names"]
        self.feature_importances: list[dict[str, Any]] = self.artifact["feature_importances"]
        self.metrics_path = metrics_path

        self._shap_explainer = None
        if HAS_SHAP and self.explainer_estimator is not None:
            try:
                self._shap_explainer = shap.TreeExplainer(self.explainer_estimator)
            except Exception:
                self._shap_explainer = None

    def classify_probability(
        self,
        probability: float,
        suspicious_threshold: float = 0.35,
        high_risk_threshold: float = 0.70,
    ) -> tuple[str, str, str]:
        """Map calibrated probability to (prediction_label, risk_category, status_label)."""
        if probability >= high_risk_threshold:
            return "Fraudulent", "HIGH RISK", "FLAGGED"
        if probability >= suspicious_threshold:
            return "Suspicious", "SUSPICIOUS", "REVIEW"
        return "Legitimate", "LOW RISK", "CLEARED"

    def _extract_shap_factors(
        self,
        x_proc_row: np.ndarray,
        engineered_row: pd.Series,
        probability: float,
        top_k: int = 4,
    ) -> list[dict[str, Any]]:
        """Compute local feature attributions via SHAP TreeExplainer (with grounded fallback)."""
        contributions: np.ndarray | None = None

        if self._shap_explainer is not None:
            try:
                shap_vals = self._shap_explainer.shap_values(x_proc_row.reshape(1, -1))
                # Handle scikit-learn RF list output [class0, class1], 3D array (1, n_features, 2), or 2D array
                if isinstance(shap_vals, list):
                    arr = np.asarray(shap_vals[1] if len(shap_vals) > 1 else shap_vals[0])
                    contributions = arr[0]
                else:
                    arr = np.asarray(shap_vals)
                    if arr.ndim == 3:
                        contributions = arr[0, :, 1] if arr.shape[2] > 1 else arr[0, :, 0]
                    elif arr.ndim == 2:
                        contributions = arr[0]
            except Exception:
                contributions = None

        if contributions is None:
            # Grounded fallback: standardized deviation * learned global tree importance
            imp_map = {item["feature"]: item["importance"] for item in self.feature_importances}
            weights = np.array([imp_map.get(f, 0.0) for f in self.feature_names], dtype=float)
            contributions = x_proc_row * weights

        # Rank features by positive risk push (or largest magnitude for low-risk transactions)
        if probability >= 0.35:
            ordered_idx = np.argsort(contributions)[::-1]
        else:
            ordered_idx = np.argsort(np.abs(contributions))[::-1]

        factors: list[dict[str, Any]] = []
        for idx in ordered_idx:
            fname = self.feature_names[int(idx)]
            impact = float(contributions[int(idx)])
            if probability >= 0.35 and impact <= 0.0 and len(factors) >= 2:
                continue
            display = FEATURE_DISPLAY_NAMES.get(fname, fname)
            reason = self._describe_feature_signal(fname, impact, engineered_row, probability)
            factors.append(
                {
                    "feature": fname,
                    "display_name": display,
                    "impact": round(impact, 4),
                    "direction": "increases_risk" if impact >= 0 else "reduces_risk",
                    "description": reason,
                }
            )
            if len(factors) >= top_k:
                break

        return factors

    @staticmethod
    def _describe_feature_signal(
        feature_name: str,
        impact: float,
        eng: pd.Series,
        probability: float,
    ) -> str:
        """Turn an actual feature + SHAP impact into a concise grounded explanation."""
        amt = float(eng["amount"])
        err_orig = float(eng["error_balance_orig"])
        err_dest = float(eng["error_balance_dest"])
        sender_diff = float(eng["sender_balance_diff"])
        ratio_orig = float(eng["amount_to_orig_ratio"])
        tx_type = str(eng["type"])
        direction = "elevated" if impact >= 0 else "lowered"

        if feature_name == "is_zero_orig_after" and eng["is_zero_orig_after"] == 1:
            return f"Sender balance dropped to 0.00 after transaction (SHAP impact: {impact:+.3f})."
        if feature_name in ("error_balance_orig", "abs_error_balance_orig"):
            return f"Sender balance ledger delta of {err_orig:,.2f} {direction} fraud risk (SHAP: {impact:+.3f})."
        if feature_name in ("error_balance_dest", "abs_error_balance_dest"):
            return f"Receiver balance ledger delta of {err_dest:,.2f} {direction} fraud risk (SHAP: {impact:+.3f})."
        if feature_name == "is_dest_unchanged" and eng["is_dest_unchanged"] == 1:
            return f"Receiver balance remained unchanged despite {amt:,.2f} transfer (SHAP: {impact:+.3f})."
        if feature_name == "sender_balance_diff":
            return f"Sender balance movement of {sender_diff:,.2f} {direction} risk score (SHAP: {impact:+.3f})."
        if feature_name == "amount_to_orig_ratio":
            return f"Transaction-to-sender-balance ratio ({ratio_orig:.2f}x) {direction} risk (SHAP: {impact:+.3f})."
        if feature_name in ("amount", "log_amount"):
            return f"Transaction amount ({amt:,.2f}) {direction} risk relative to learned distribution (SHAP: {impact:+.3f})."
        if feature_name.startswith("type_"):
            return f"Transaction channel '{tx_type}' {direction} predicted risk (SHAP: {impact:+.3f})."
        if feature_name in ("is_night_tx", "hour_of_day"):
            return f"Transaction time window (hour {int(eng['hour_of_day']):02d}:00) {direction} risk (SHAP: {impact:+.3f})."

        label = FEATURE_DISPLAY_NAMES.get(feature_name, feature_name)
        verb = "contributed to" if probability >= 0.35 and impact >= 0 else "influenced"
        return f"{label} {verb} prediction (SHAP impact: {impact:+.3f})."

    def predict_single(
        self,
        transaction: dict[str, Any],
        suspicious_threshold: float = 0.35,
        high_risk_threshold: float = 0.70,
    ) -> dict[str, Any]:
        """Run preprocessing, model inference, risk scoring, and SHAP explanation for 1 transaction."""
        df = pd.DataFrame([{col: transaction[col] for col in REQUIRED_RAW_COLUMNS}])
        eng_df = compute_engineered_features(df)
        x_proc = self.preprocessor.transform(df)
        prob = float(self.classifier.predict_proba(x_proc)[0, 1])
        prob = float(np.clip(prob, 0.0, 1.0))

        risk_score = round(prob * 100.0, 2)
        prediction_label, risk_category, status_label = self.classify_probability(
            prob,
            suspicious_threshold=suspicious_threshold,
            high_risk_threshold=high_risk_threshold,
        )
        factors = self._extract_shap_factors(x_proc[0], eng_df.iloc[0], prob, top_k=4)

        return {
            "model_name": self.model_name,
            "fraud_probability": round(prob, 4),
            "fraud_probability_pct": round(prob * 100.0, 2),
            "risk_score": risk_score,
            "prediction": prediction_label,
            "risk_category": risk_category,
            "status": status_label,
            "thresholds_used": {
                "suspicious_threshold": suspicious_threshold,
                "high_risk_threshold": high_risk_threshold,
            },
            "contributing_factors": factors,
            "engineered_summary": {
                "sender_balance_diff": round(float(eng_df.iloc[0]["sender_balance_diff"]), 2),
                "receiver_balance_diff": round(float(eng_df.iloc[0]["receiver_balance_diff"]), 2),
                "error_balance_orig": round(float(eng_df.iloc[0]["error_balance_orig"]), 2),
                "error_balance_dest": round(float(eng_df.iloc[0]["error_balance_dest"]), 2),
                "is_zero_orig_after": bool(eng_df.iloc[0]["is_zero_orig_after"] == 1),
                "is_dest_unchanged": bool(eng_df.iloc[0]["is_dest_unchanged"] == 1),
            },
        }

    def predict_batch(
        self,
        df: pd.DataFrame,
        suspicious_threshold: float = 0.35,
        high_risk_threshold: float = 0.70,
    ) -> list[dict[str, Any]]:
        """Run vectorized preprocessing and inference over a DataFrame of transactions."""
        raw_df = df[REQUIRED_RAW_COLUMNS].copy()
        x_proc = self.preprocessor.transform(raw_df)
        probs = np.clip(self.classifier.predict_proba(x_proc)[:, 1], 0.0, 1.0)

        results: list[dict[str, Any]] = []
        for idx, prob in enumerate(probs):
            p = float(prob)
            pred_label, risk_cat, status_label = self.classify_probability(
                p,
                suspicious_threshold=suspicious_threshold,
                high_risk_threshold=high_risk_threshold,
            )
            results.append(
                {
                    "row_index": idx,
                    "fraud_probability": round(p, 4),
                    "fraud_probability_pct": round(p * 100.0, 2),
                    "risk_score": round(p * 100.0, 2),
                    "prediction": pred_label,
                    "risk_category": risk_cat,
                    "status": status_label,
                }
            )
        return results

    def get_model_metrics(self) -> dict[str, Any]:
        """Load persisted training & evaluation metrics JSON."""
        if not self.metrics_path.exists():
            return {}
        return json.loads(self.metrics_path.read_text(encoding="utf-8"))
