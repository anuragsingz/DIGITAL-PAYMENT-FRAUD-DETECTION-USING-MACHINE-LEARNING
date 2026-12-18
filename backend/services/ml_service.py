"""
Singleton ML Predictor Service bridging FastAPI with ml/predict.py.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
import sys

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ml.predict import FraudPredictor


@lru_cache(maxsize=1)
def get_predictor() -> FraudPredictor:
    """Load the serialized Joblib ML pipeline once per process."""
    return FraudPredictor()
