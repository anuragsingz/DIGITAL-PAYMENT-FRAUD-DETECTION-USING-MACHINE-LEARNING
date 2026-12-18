"""
Complete ML Training & Model Comparison Pipeline for FraudGuard AI.

Trains and compares Logistic Regression, Decision Tree, Random Forest, XGBoost,
and Isolation Forest on PaySim transaction data using stratified splitting and
leakage-free preprocessing. Saves the best pipeline with Joblib and exports
full evaluation metrics to JSON.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier

try:
    from xgboost import XGBClassifier
    HAS_XGBOOST = True
except ImportError:
    HAS_XGBOOST = False

# Ensure project root is importable when executed directly
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ml.dataset.generate_paysim import generate_paysim_dataset
from ml.evaluate import evaluate_binary_classifier
from ml.preprocessing import (
    FEATURE_DISPLAY_NAMES,
    REQUIRED_RAW_COLUMNS,
    FeatureEngineer,
    build_column_preprocessor,
    get_transformed_feature_names,
)


DATASET_DIR = Path(__file__).resolve().parent / "dataset"
SAVED_MODEL_DIR = Path(__file__).resolve().parent / "saved_model"


def resolve_dataset(csv_path: Path | None = None) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Locate an existing PaySim CSV or generate the PaySim-schema synthetic dataset."""
    candidates = []
    if csv_path is not None:
        candidates.append(csv_path)
    candidates.extend(
        [
            DATASET_DIR / "PS_20174392719_1491204394573_log.csv",
            DATASET_DIR / "paysim.csv",
            DATASET_DIR / "paysim_synthetic.csv",
        ]
    )

    chosen = next((p for p in candidates if p.exists()), None)
    if chosen is not None and chosen.name != "paysim_synthetic.csv":
        df = pd.read_csv(chosen)
        source_meta = {
            "source_type": "kaggle_paysim_csv",
            "file_name": chosen.name,
            "is_synthetic_demo": False,
        }
        return df, source_meta

    synthetic_path = DATASET_DIR / "paysim_synthetic.csv"
    if synthetic_path.exists():
        df = pd.read_csv(synthetic_path)
    else:
        df = generate_paysim_dataset(n_rows=60000, fraud_ratio=0.018, seed=42, output_path=synthetic_path)

    source_meta = {
        "source_type": "paysim_schema_synthetic_benchmark",
        "file_name": synthetic_path.name,
        "is_synthetic_demo": True,
        "note": (
            "Trained on a 60,000-row PaySim-schema synthetic benchmark dataset reproducing "
            "PaySim mobile money fraud dynamics. Drop the full Kaggle PaySim CSV into "
            "ml/dataset/ and re-run ml/train.py to train on the full 6.3M-row dataset."
        ),
    }
    return df, source_meta


def compute_dataset_eda(df: pd.DataFrame, source_meta: dict[str, Any]) -> dict[str, Any]:
    """Compute real exploratory data analysis metrics directly from the loaded dataset."""
    total_rows = int(len(df))
    fraud_count = int(df["isFraud"].sum())
    legit_count = int(total_rows - fraud_count)
    fraud_rate = round((fraud_count / total_rows) * 100.0, 4) if total_rows else 0.0

    missing_values = {col: int(df[col].isna().sum()) for col in df.columns}

    type_breakdown = []
    for tx_type, grp in df.groupby("type"):
        t_total = int(len(grp))
        t_fraud = int(grp["isFraud"].sum())
        type_breakdown.append(
            {
                "type": str(tx_type),
                "total_count": t_total,
                "fraud_count": t_fraud,
                "legit_count": int(t_total - t_fraud),
                "fraud_rate_pct": round((t_fraud / t_total) * 100.0, 3) if t_total else 0.0,
                "avg_amount": round(float(grp["amount"].mean()), 2),
                "total_amount": round(float(grp["amount"].sum()), 2),
            }
        )
    type_breakdown.sort(key=lambda x: x["total_count"], reverse=True)

    fraud_df = df[df["isFraud"] == 1]
    legit_df = df[df["isFraud"] == 0]

    amount_bins = [0, 1000, 10000, 50000, 200000, 1000000, float("inf")]
    amount_labels = ["<1K", "1K-10K", "10K-50K", "50K-200K", "200K-1M", ">1M"]
    binned = pd.cut(df["amount"], bins=amount_bins, labels=amount_labels, right=False)
    amount_distribution = []
    for label in amount_labels:
        mask = binned == label
        sub = df[mask]
        amount_distribution.append(
            {
                "bucket": label,
                "total_count": int(len(sub)),
                "fraud_count": int(sub["isFraud"].sum()) if len(sub) else 0,
                "legit_count": int((sub["isFraud"] == 0).sum()) if len(sub) else 0,
            }
        )

    return {
        "source": source_meta,
        "total_rows": total_rows,
        "num_raw_columns": int(len(df.columns)),
        "columns": list(df.columns),
        "missing_values": missing_values,
        "total_missing": int(sum(missing_values.values())),
        "fraud_count": fraud_count,
        "legit_count": legit_count,
        "fraud_rate_pct": fraud_rate,
        "type_breakdown": type_breakdown,
        "amount_distribution": amount_distribution,
        "amount_stats": {
            "legit_mean": round(float(legit_df["amount"].mean()), 2) if len(legit_df) else 0.0,
            "legit_median": round(float(legit_df["amount"].median()), 2) if len(legit_df) else 0.0,
            "fraud_mean": round(float(fraud_df["amount"].mean()), 2) if len(fraud_df) else 0.0,
            "fraud_median": round(float(fraud_df["amount"].median()), 2) if len(fraud_df) else 0.0,
            "max_amount": round(float(df["amount"].max()), 2),
        },
    }


def train_and_evaluate(csv_path: Path | None = None, max_rows: int | None = None) -> dict[str, Any]:
    """Run full stratified training, multi-model evaluation, and save pipeline artifacts."""
    df, source_meta = resolve_dataset(csv_path)
    if max_rows is not None and len(df) > max_rows:
        # Stratified subsample if working with huge external Kaggle CSV
        df, _ = train_test_split(df, train_size=max_rows, stratify=df["isFraud"], random_state=42)
        df = df.reset_index(drop=True)

    eda_summary = compute_dataset_eda(df, source_meta)

    X = df[REQUIRED_RAW_COLUMNS].copy()
    y = df["isFraud"].astype(int).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )

    preprocessor_pipeline = Pipeline(
        steps=[
            ("feature_engineer", FeatureEngineer()),
            ("column_transformer", build_column_preprocessor()),
        ]
    )

    X_train_proc = preprocessor_pipeline.fit_transform(X_train)
    X_test_proc = preprocessor_pipeline.transform(X_test)
    feature_names_out = get_transformed_feature_names()

    neg_count = int((y_train == 0).sum())
    pos_count = int((y_train == 1).sum())
    scale_pos_weight = max(1.0, neg_count / max(1, pos_count))
    fraud_rate = pos_count / max(1, len(y_train))

    results: list[dict[str, Any]] = []

    # 1. Logistic Regression
    lr = LogisticRegression(
        class_weight="balanced",
        max_iter=1000,
        random_state=42,
    )
    lr.fit(X_train_proc, y_train)
    lr_probs = lr.predict_proba(X_test_proc)[:, 1]
    results.append(
        evaluate_binary_classifier(
            "Logistic Regression",
            y_test,
            lr_probs,
            threshold=0.5,
            description="Linear probabilistic baseline with balanced class weights.",
        )
    )

    # 2. Decision Tree
    dt = DecisionTreeClassifier(
        max_depth=10,
        min_samples_leaf=10,
        class_weight="balanced",
        random_state=42,
    )
    dt.fit(X_train_proc, y_train)
    dt_probs = dt.predict_proba(X_test_proc)[:, 1]
    results.append(
        evaluate_binary_classifier(
            "Decision Tree",
            y_test,
            dt_probs,
            threshold=0.5,
            description="Interpretable single-tree rule learner with depth regularization.",
        )
    )

    # 3. Random Forest (calibrated for accurate fraud probabilities, plus raw RF for SHAP/importances)
    rf_base = RandomForestClassifier(
        n_estimators=160,
        max_depth=16,
        min_samples_leaf=4,
        class_weight="balanced_subsample",
        n_jobs=-1,
        random_state=42,
    )
    rf_base.fit(X_train_proc, y_train)

    rf_calibrated = CalibratedClassifierCV(
        estimator=RandomForestClassifier(
            n_estimators=160,
            max_depth=16,
            min_samples_leaf=4,
            class_weight="balanced_subsample",
            n_jobs=-1,
            random_state=42,
        ),
        method="sigmoid",
        cv=StratifiedKFold(n_splits=3, shuffle=True, random_state=42),
    )
    rf_calibrated.fit(X_train_proc, y_train)
    rf_probs = rf_calibrated.predict_proba(X_test_proc)[:, 1]
    rf_eval = evaluate_binary_classifier(
        "Random Forest",
        y_test,
        rf_probs,
        threshold=0.5,
        description="Ensemble of decorrelated decision trees with sigmoid probability calibration.",
    )
    results.append(rf_eval)

    # 4. XGBoost (when available)
    xgb_model = None
    if HAS_XGBOOST:
        xgb_base = XGBClassifier(
            n_estimators=180,
            max_depth=6,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            scale_pos_weight=scale_pos_weight,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
        )
        xgb_base.fit(X_train_proc, y_train)
        xgb_calibrated = CalibratedClassifierCV(
            estimator=XGBClassifier(
                n_estimators=180,
                max_depth=6,
                learning_rate=0.08,
                subsample=0.85,
                colsample_bytree=0.85,
                scale_pos_weight=scale_pos_weight,
                eval_metric="logloss",
                random_state=42,
                n_jobs=-1,
            ),
            method="sigmoid",
            cv=StratifiedKFold(n_splits=3, shuffle=True, random_state=42),
        )
        xgb_calibrated.fit(X_train_proc, y_train)
        xgb_probs = xgb_calibrated.predict_proba(X_test_proc)[:, 1]
        xgb_eval = evaluate_binary_classifier(
            "XGBoost",
            y_test,
            xgb_probs,
            threshold=0.5,
            description="Gradient boosted trees with imbalance weighting and probability calibration.",
        )
        results.append(xgb_eval)
        xgb_model = (xgb_calibrated, xgb_base, xgb_eval)

    # 5. Isolation Forest (unsupervised anomaly baseline)
    iso = IsolationForest(
        n_estimators=120,
        contamination=min(0.1, max(0.005, fraud_rate)),
        random_state=42,
        n_jobs=-1,
    )
    iso.fit(X_train_proc)
    raw_scores = -iso.decision_function(X_test_proc)
    min_s, max_s = float(raw_scores.min()), float(raw_scores.max())
    iso_probs = (raw_scores - min_s) / (max_s - min_s + 1e-9)
    iso_pred_labels = (iso.predict(X_test_proc) == -1).astype(int)
    # Compute threshold matching IsolationForest's contamination boundary
    iso_thresh = float(np.min(iso_probs[iso_pred_labels == 1])) if np.any(iso_pred_labels == 1) else 0.5
    results.append(
        evaluate_binary_classifier(
            "Isolation Forest",
            y_test,
            iso_probs,
            threshold=iso_thresh,
            description="Unsupervised tree-based anomaly detector evaluated on test labels.",
        )
    )

    # Model selection: Random Forest primary unless XGBoost decisively outperforms on F1 & PR-AUC
    selected_name = "Random Forest"
    selected_classifier = rf_calibrated
    explainer_estimator = rf_base
    selected_eval = rf_eval
    selection_reason = (
        "Random Forest was selected as the primary production model for its strong precision-recall "
        "balance, robustness against noisy balance anomalies, native SHAP TreeExplainer interpretability, "
        "and well-calibrated fraud probability estimates."
    )

    if xgb_model is not None:
        xgb_cal, xgb_raw, xgb_res = xgb_model
        if xgb_res["f1_score"] > rf_eval["f1_score"] + 0.015 and xgb_res["pr_auc"] >= rf_eval["pr_auc"]:
            selected_name = "XGBoost"
            selected_classifier = xgb_cal
            explainer_estimator = xgb_raw
            selected_eval = xgb_res
            selection_reason = (
                f"XGBoost outperformed Random Forest on F1-score ({xgb_res['f1_score']:.4f} vs "
                f"{rf_eval['f1_score']:.4f}) and PR-AUC ({xgb_res['pr_auc']:.4f} vs "
                f"{rf_eval['pr_auc']:.4f}) on the stratified test split while supporting SHAP TreeExplainer."
            )

    importances_arr = explainer_estimator.feature_importances_
    feature_importances = [
        {
            "feature": fname,
            "display_name": FEATURE_DISPLAY_NAMES.get(fname, fname),
            "importance": round(float(imp), 5),
        }
        for fname, imp in sorted(
            zip(feature_names_out, importances_arr),
            key=lambda pair: pair[1],
            reverse=True,
        )
    ]

    trained_at = datetime.now(timezone.utc).isoformat()
    SAVED_MODEL_DIR.mkdir(parents=True, exist_ok=True)

    artifact = {
        "preprocessor_pipeline": preprocessor_pipeline,
        "classifier": selected_classifier,
        "explainer_estimator": explainer_estimator,
        "model_name": selected_name,
        "feature_names": feature_names_out,
        "feature_importances": feature_importances,
        "train_feature_means": np.mean(X_train_proc, axis=0).tolist(),
        "train_feature_stds": np.std(X_train_proc, axis=0).tolist(),
        "default_thresholds": {"suspicious": 0.35, "high_risk": 0.70},
        "dataset_source": source_meta,
        "trained_at": trained_at,
    }

    pipeline_path = SAVED_MODEL_DIR / "fraud_pipeline.joblib"
    joblib.dump(artifact, pipeline_path)

    metrics_payload = {
        "selected_model": selected_name,
        "selection_reason": selection_reason,
        "trained_at": trained_at,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "train_fraud_count": pos_count,
        "test_fraud_count": int(y_test.sum()),
        "dataset_info": eda_summary,
        "feature_engineering": {
            "raw_input_features": REQUIRED_RAW_COLUMNS,
            "engineered_features": [
                {"name": f, "display_name": FEATURE_DISPLAY_NAMES.get(f, f)}
                for f in feature_names_out
            ],
            "total_model_features": len(feature_names_out),
            "leakage_prevention": (
                "Excluded post-hoc identifiers (nameOrig, nameDest, isFlaggedFraud) and fit "
                "all imputers, scalers, and encoders strictly on the 80% stratified training fold."
            ),
            "imbalance_handling": (
                f"Stratified 80/20 split (fraud rate {eda_summary['fraud_rate_pct']}%), balanced class "
                "weighting during tree/linear fitting, and 3-fold stratified sigmoid calibration."
            ),
        },
        "selected_metrics": selected_eval,
        "model_comparison": results,
        "feature_importances": feature_importances,
        "algorithm_explanations": [
            {
                "name": "Logistic Regression",
                "role": "Linear Baseline",
                "summary": "Models log-odds of fraud as a linear combination of scaled transaction features using balanced class weights.",
                "pros": "Fast training, transparent coefficients, strong baseline benchmark.",
                "cons": "Cannot natively capture non-linear interactions such as balance drainage combined with transaction type.",
            },
            {
                "name": "Decision Tree",
                "role": "Rule-Based Baseline",
                "summary": "Recursively partitions feature space into human-readable threshold rules based on Gini impurity.",
                "pros": "Highly interpretable decision paths and handles non-linear thresholds.",
                "cons": "Single trees have higher variance and can overfit without ensemble averaging.",
            },
            {
                "name": "Random Forest",
                "role": "Primary Ensemble Classifier",
                "summary": "Bagged ensemble of 160 depth-regularized decision trees trained on bootstrap samples with balanced subsampling and sigmoid probability calibration.",
                "pros": "High precision-recall stability, resistant to outliers, captures complex balance-error interactions, supports SHAP TreeExplainer.",
                "cons": "Larger serialized model footprint than single linear models.",
            },
            {
                "name": "XGBoost",
                "role": "Gradient Boosted Challenger",
                "summary": "Sequential gradient boosted decision trees optimizing regularized log-loss with scale_pos_weight for class imbalance.",
                "pros": "State-of-the-art tabular performance and fast inference.",
                "cons": "Requires careful hyperparameter tuning to avoid overfitting minority fraud noise.",
            },
            {
                "name": "Isolation Forest",
                "role": "Unsupervised Anomaly Baseline",
                "summary": "Isolates anomalous transactions via random feature splits without using fraud labels during tree construction.",
                "pros": "Detects novel zero-day fraud patterns even without labeled examples.",
                "cons": "Lower precision than supervised models because legitimate high-value transfers also look isolated.",
            },
        ],
    }

    metrics_path = SAVED_MODEL_DIR / "model_metrics.json"
    metrics_path.write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")
    return metrics_payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train FraudGuard AI models")
    parser.add_argument("--csv", type=Path, default=None, help="Optional path to PaySim CSV")
    parser.add_argument("--max-rows", type=int, default=None, help="Optional max rows for fast training")
    args = parser.parse_args()

    summary = train_and_evaluate(csv_path=args.csv, max_rows=args.max_rows)
    print(f"Selected model: {summary['selected_model']}")
    for m in summary["model_comparison"]:
        print(
            f"  - {m['model_name']:20s} | Prec={m['precision']:.4f} | Rec={m['recall']:.4f} "
            f"| F1={m['f1_score']:.4f} | ROC-AUC={m['roc_auc']:.4f} | PR-AUC={m['pr_auc']:.4f}"
        )
