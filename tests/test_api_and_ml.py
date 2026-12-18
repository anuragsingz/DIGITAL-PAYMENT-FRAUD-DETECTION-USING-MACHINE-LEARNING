"""
Comprehensive Automated Test Suite for FraudGuard AI.
Covers ML inference, authentication, RBAC, prediction APIs, CSV batch upload,
transaction history, analytics, and administrator operations.
"""

from __future__ import annotations

import os
from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

# Use isolated test SQLite DB before importing backend app
TEST_DB_PATH = PROJECT_ROOT / "tests" / "test_fraudguard.db"
if TEST_DB_PATH.exists():
    TEST_DB_PATH.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["SEED_DEMO_DATA"] = "true"
os.environ["JWT_SECRET_KEY"] = "test-only-jwt-secret-that-is-never-used-outside-tests"
os.environ["DEMO_ADMIN_PASSWORD"] = "test-only-admin-password"
os.environ["DEMO_USER_PASSWORD"] = "test-only-analyst-password"

TEST_DEMO_ADMIN_PASSWORD = os.environ["DEMO_ADMIN_PASSWORD"]
TEST_DEMO_USER_PASSWORD = os.environ["DEMO_USER_PASSWORD"]

from backend.config import get_settings  # noqa: E402
get_settings.cache_clear()

from backend.database.connection import engine  # noqa: E402
from backend.main import app  # noqa: E402
from ml.predict import FraudPredictor  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


def test_health_and_ml_pipeline(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["selected_model"] in ("Random Forest", "XGBoost")

    predictor = FraudPredictor()
    legit_out = predictor.predict_single(
        {
            "type": "PAYMENT",
            "amount": 1850.0,
            "step": 22,
            "oldbalanceOrg": 25000.0,
            "newbalanceOrig": 23150.0,
            "oldbalanceDest": 0.0,
            "newbalanceDest": 0.0,
        }
    )
    assert legit_out["prediction"] == "Legitimate"
    assert legit_out["risk_score"] < 35.0
    assert len(legit_out["contributing_factors"]) > 0

    fraud_out = predictor.predict_single(
        {
            "type": "TRANSFER",
            "amount": 485000.0,
            "step": 218,
            "oldbalanceOrg": 485000.0,
            "newbalanceOrig": 0.0,
            "oldbalanceDest": 0.0,
            "newbalanceDest": 0.0,
        }
    )
    assert fraud_out["prediction"] in ("Fraudulent", "Suspicious")
    assert fraud_out["risk_score"] >= 35.0


def test_auth_register_login_and_rbac(client: TestClient):
    # Register new regular user
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Analyst",
            "email": "test.analyst@example.com",
            "password": "StrongPass123!",
        },
    )
    assert reg.status_code == 201
    user_token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "user"

    # Regular user cannot access admin endpoints
    forbidden = client.get(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert forbidden.status_code == 403

    # Demo admin can log in and access admin endpoints
    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@fraudguard.demo", "password": TEST_DEMO_ADMIN_PASSWORD},
    )
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    users_res = client.get(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert users_res.status_code == 200
    assert len(users_res.json()["users"]) >= 3


def test_single_predict_history_and_alerts(client: TestClient):
    login = client.post(
        "/api/auth/login",
        json={"email": "analyst@fraudguard.demo", "password": TEST_DEMO_USER_PASSWORD},
    )
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    pred = client.post(
        "/api/predict",
        headers=headers,
        json={
            "type": "TRANSFER",
            "amount": 520000.0,
            "step": 250,
            "oldbalanceOrg": 520000.0,
            "newbalanceOrig": 0.0,
            "oldbalanceDest": 0.0,
            "newbalanceDest": 0.0,
        },
    )
    assert pred.status_code == 200
    data = pred.json()
    assert data["transaction_code"].startswith("TXN-")
    assert data["risk_score"] >= 35.0
    assert len(data["contributing_factors"]) >= 1

    # Inspect transaction detail
    tx_detail = client.get(f"/api/transactions/{data['transaction_id']}", headers=headers)
    assert tx_detail.status_code == 200
    assert tx_detail.json()["transaction_code"] == data["transaction_code"]

    # Dashboard & Analytics endpoints
    stats = client.get("/api/dashboard/stats", headers=headers)
    assert stats.status_code == 200
    assert stats.json()["kpis"]["total_transactions"] >= 1

    analytics = client.get("/api/analytics/fraud", headers=headers)
    assert analytics.status_code == 200
    assert len(analytics.json()["model_evaluation"]["model_comparison"]) == 5


def test_batch_csv_upload_and_validation(client: TestClient):
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@fraudguard.demo", "password": TEST_DEMO_ADMIN_PASSWORD},
    )
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    valid_csv = (
        "step,type,amount,oldbalanceOrg,newbalanceOrig,oldbalanceDest,newbalanceDest\n"
        "14,PAYMENT,1500.0,20000.0,18500.0,0.0,0.0\n"
        "218,TRANSFER,485000.0,485000.0,0.0,0.0,0.0\n"
    ).encode("utf-8")

    res = client.post(
        "/api/predict/batch",
        headers=headers,
        files={"file": ("batch_test.csv", valid_csv, "text/csv")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["total_rows"] == 2
    assert "transaction_code" in body["csv_content"]

    # Missing required column validation
    bad_csv = b"step,type,amount\n14,PAYMENT,100\n"
    bad_res = client.post(
        "/api/predict/batch",
        headers=headers,
        files={"file": ("bad.csv", bad_csv, "text/csv")},
    )
    assert bad_res.status_code == 422


def test_history_filtering_and_admin_triage(client: TestClient):
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@fraudguard.demo", "password": TEST_DEMO_ADMIN_PASSWORD},
    )
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Transaction history search, filter, sort, pagination
    hist = client.get(
        "/api/transactions?tx_type=TRANSFER&sort_by=amount&sort_order=desc&page=1&page_size=5",
        headers=headers,
    )
    assert hist.status_code == 200
    assert len(hist.json()["items"]) >= 1

    # Model metrics endpoint
    metrics = client.get("/api/model/metrics", headers=headers)
    assert metrics.status_code == 200
    assert len(metrics.json()["algorithm_explanations"]) == 5

    # Admin alerts & triage update
    alerts_res = client.get("/api/admin/alerts", headers=headers)
    assert alerts_res.status_code == 200
    alerts = alerts_res.json()["alerts"]
    assert len(alerts) >= 1

    first_alert_id = alerts[0]["id"]
    patch_res = client.patch(
        f"/api/admin/alerts/{first_alert_id}",
        headers=headers,
        json={"alert_status": "RESOLVED"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["alert_status"] == "RESOLVED"

    # Admin activity logs
    logs_res = client.get("/api/admin/logs?limit=20", headers=headers)
    assert logs_res.status_code == 200
    assert len(logs_res.json()["logs"]) >= 1

    # Logout endpoint
    logout_res = client.post("/api/auth/logout", headers=headers)
    assert logout_res.status_code == 200
