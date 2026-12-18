"""
Model evaluation utilities for FraudGuard AI.
Computes imbalanced classification metrics, confusion matrices, and curve summaries.
"""

from __future__ import annotations

from typing import Any
import numpy as np
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)


def _sample_curve_points(x_vals: np.ndarray, y_vals: np.ndarray, n_points: int = 21) -> list[dict[str, float]]:
    """Downsample ROC or PR curve points cleanly for JSON serialization and charting."""
    if len(x_vals) == 0:
        return []
    indices = np.linspace(0, len(x_vals) - 1, min(n_points, len(x_vals)), dtype=int)
    return [
        {"x": round(float(x_vals[i]), 4), "y": round(float(y_vals[i]), 4)}
        for i in indices
    ]


def evaluate_binary_classifier(
    name: str,
    y_true: np.ndarray,
    y_prob: np.ndarray,
    threshold: float = 0.5,
    description: str = "",
) -> dict[str, Any]:
    """Compute precision, recall, F1, ROC-AUC, PR-AUC, confusion matrix, and curves."""
    y_pred = (y_prob >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))

    fpr, tpr, _ = roc_curve(y_true, y_prob)
    prec_curve, rec_curve, _ = precision_recall_curve(y_true, y_prob)

    return {
        "model_name": name,
        "description": description,
        "threshold": round(float(threshold), 4),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "confusion_matrix": {
            "tn": tn,
            "fp": fp,
            "fn": fn,
            "tp": tp,
            "matrix": [[tn, fp], [fn, tp]],
        },
        "roc_curve": _sample_curve_points(fpr, tpr, n_points=21),
        "pr_curve": _sample_curve_points(rec_curve[::-1], prec_curve[::-1], n_points=21),
    }
