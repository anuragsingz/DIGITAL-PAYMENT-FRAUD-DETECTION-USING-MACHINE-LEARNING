"""
Shared Preprocessing & Feature Engineering for FraudGuard AI.

Guarantees identical transformations during both model training and live API inference
with zero data leakage (only features known at transaction submission time are used).
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


TRANSACTION_TYPES = ["PAYMENT", "TRANSFER", "CASH_IN", "CASH_OUT", "DEBIT"]

REQUIRED_RAW_COLUMNS = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "newbalanceOrig",
    "oldbalanceDest",
    "newbalanceDest",
]

ENGINEERED_NUMERIC_COLUMNS = [
    "step",
    "amount",
    "log_amount",
    "oldbalanceOrg",
    "newbalanceOrig",
    "oldbalanceDest",
    "newbalanceDest",
    "sender_balance_diff",
    "receiver_balance_diff",
    "error_balance_orig",
    "error_balance_dest",
    "abs_error_balance_orig",
    "abs_error_balance_dest",
    "amount_to_orig_ratio",
    "amount_to_dest_ratio",
    "is_zero_orig_after",
    "is_zero_orig_before",
    "is_zero_dest_before",
    "is_dest_unchanged",
    "hour_of_day",
    "is_night_tx",
]

CATEGORICAL_COLUMNS = ["type"]


def compute_engineered_features(df: pd.DataFrame) -> pd.DataFrame:
    """Compute prediction-time engineered features from raw PaySim transaction fields."""
    missing = [col for col in REQUIRED_RAW_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"Missing required transaction columns: {missing}")

    out = pd.DataFrame(index=df.index)

    step = pd.to_numeric(df["step"], errors="coerce").fillna(1).clip(lower=0)
    amount = pd.to_numeric(df["amount"], errors="coerce").fillna(0.0).clip(lower=0.0)
    old_org = pd.to_numeric(df["oldbalanceOrg"], errors="coerce").fillna(0.0).clip(lower=0.0)
    new_org = pd.to_numeric(df["newbalanceOrig"], errors="coerce").fillna(0.0).clip(lower=0.0)
    old_dest = pd.to_numeric(df["oldbalanceDest"], errors="coerce").fillna(0.0).clip(lower=0.0)
    new_dest = pd.to_numeric(df["newbalanceDest"], errors="coerce").fillna(0.0).clip(lower=0.0)
    tx_type = df["type"].astype(str).str.strip().str.upper()

    sender_diff = old_org - new_org
    receiver_diff = new_dest - old_dest
    err_orig = new_org + amount - old_org
    err_dest = old_dest + amount - new_dest
    hour = step % 24

    out["step"] = step
    out["amount"] = amount
    out["log_amount"] = np.log1p(amount)
    out["oldbalanceOrg"] = old_org
    out["newbalanceOrig"] = new_org
    out["oldbalanceDest"] = old_dest
    out["newbalanceDest"] = new_dest
    out["sender_balance_diff"] = sender_diff
    out["receiver_balance_diff"] = receiver_diff
    out["error_balance_orig"] = err_orig
    out["error_balance_dest"] = err_dest
    out["abs_error_balance_orig"] = np.abs(err_orig)
    out["abs_error_balance_dest"] = np.abs(err_dest)
    out["amount_to_orig_ratio"] = amount / (old_org + 1.0)
    out["amount_to_dest_ratio"] = amount / (old_dest + 1.0)
    out["is_zero_orig_after"] = ((new_org == 0) & (old_org > 0)).astype(float)
    out["is_zero_orig_before"] = (old_org == 0).astype(float)
    out["is_zero_dest_before"] = (old_dest == 0).astype(float)
    out["is_dest_unchanged"] = ((old_dest == new_dest) & (amount > 0)).astype(float)
    out["hour_of_day"] = hour
    out["is_night_tx"] = ((hour < 6) | (hour >= 22)).astype(float)
    out["type"] = tx_type

    return out


class FeatureEngineer(BaseEstimator, TransformerMixin):
    """Scikit-learn compatible transformer applying compute_engineered_features."""

    def fit(self, X: pd.DataFrame, y=None):  # noqa: N803
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:  # noqa: N803
        return compute_engineered_features(X)


def build_column_preprocessor() -> ColumnTransformer:
    """Create the ColumnTransformer for numeric scaling and transaction type encoding."""
    numeric_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )

    categorical_pipeline = Pipeline(
        steps=[
            (
                "encoder",
                OneHotEncoder(
                    categories=[TRANSACTION_TYPES],
                    handle_unknown="ignore",
                    sparse_output=False,
                ),
            )
        ]
    )

    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipeline, ENGINEERED_NUMERIC_COLUMNS),
            ("cat", categorical_pipeline, CATEGORICAL_COLUMNS),
        ],
        remainder="drop",
    )


def get_transformed_feature_names() -> list[str]:
    """Return human-readable output feature names matching ColumnTransformer output."""
    return ENGINEERED_NUMERIC_COLUMNS + [f"type_{t}" for t in TRANSACTION_TYPES]


FEATURE_DISPLAY_NAMES = {
    "step": "Transaction Time Step",
    "amount": "Transaction Amount",
    "log_amount": "Log Transaction Amount",
    "oldbalanceOrg": "Sender Previous Balance",
    "newbalanceOrig": "Sender New Balance",
    "oldbalanceDest": "Receiver Previous Balance",
    "newbalanceDest": "Receiver New Balance",
    "sender_balance_diff": "Sender Balance Change",
    "receiver_balance_diff": "Receiver Balance Change",
    "error_balance_orig": "Sender Balance Inconsistency",
    "error_balance_dest": "Receiver Balance Inconsistency",
    "abs_error_balance_orig": "Absolute Sender Balance Error",
    "abs_error_balance_dest": "Absolute Receiver Balance Error",
    "amount_to_orig_ratio": "Amount-to-Sender-Balance Ratio",
    "amount_to_dest_ratio": "Amount-to-Receiver-Balance Ratio",
    "is_zero_orig_after": "Sender Account Emptied After Tx",
    "is_zero_orig_before": "Zero Sender Balance Before Tx",
    "is_zero_dest_before": "Zero Receiver Balance Before Tx",
    "is_dest_unchanged": "Receiver Balance Unchanged After Tx",
    "hour_of_day": "Hour of Day",
    "is_night_tx": "Off-Hours Transaction Window",
    "type_PAYMENT": "Transaction Type: PAYMENT",
    "type_TRANSFER": "Transaction Type: TRANSFER",
    "type_CASH_IN": "Transaction Type: CASH_IN",
    "type_CASH_OUT": "Transaction Type: CASH_OUT",
    "type_DEBIT": "Transaction Type: DEBIT",
}
