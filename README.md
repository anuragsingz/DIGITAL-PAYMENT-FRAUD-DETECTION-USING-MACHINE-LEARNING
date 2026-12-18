# FraudGuard AI — Intelligent Digital Payment Fraud Detection & Risk Analysis System

> **Major Project (B.Tech 7th Semester — CSE AI & ML)**  
> **Institution:** Technocrats Institute of Technology, Bhopal (Affiliated with RGPV University)

FraudGuard AI is an end-to-end full-stack web application that simulates digital payment fraud monitoring using machine learning. It ingests transaction telemetry, applies leakage-free feature engineering, predicts calibrated fraud probabilities (`Legitimate`, `Suspicious`, `Fraudulent`), computes a `0–100` risk score, provides SHAP-based factor explanations, persists transactions and alerts in a relational SQL database, and exposes an interactive fintech analytics dashboard.

> **Simulation Disclaimer:** This system simulates digital payment fraud monitoring using PaySim mobile money schemas and does not connect to live banking, UPI, or payment gateways. Never submit real banking credentials, PINs, OTPs, or CVVs.

---

## Key Features

- **Landing Page & Architecture Showcase:** Fintech security overview, live model stats, and feature breakdown.
- **Authentication & RBAC:** Bcrypt password hashing, JWT bearer authentication, and separated `admin` / `user` roles.
- **Main Dashboard:** Live database KPIs, prediction distribution, hourly volume trends, transaction type breakdown, flagged amounts, and recent transactions table.
- **Real-Time Fraud Detection Module:** Interactive transaction analyzer with configurable risk thresholds (`< 35%` Legitimate, `35%–69%` Suspicious, `>= 70%` Fraudulent), radial risk gauge, and SHAP contributing factor attributions.
- **Batch CSV Screening:** Drag-and-drop CSV upload, schema validation, preview, vectorized ML scoring, batch analytics charts, and downloadable results CSV.
- **Transaction History & Forensic Detail:** Search, multi-filter, sort, pagination, and full balance-error + SHAP inspection view.
- **Advanced Fraud Analytics & ML Model Info:** Confusion matrix, precision/recall/F1/ROC-AUC/PR-AUC metrics, feature importances, and 5-algorithm comparison (Logistic Regression, Decision Tree, Random Forest, XGBoost, Isolation Forest).
- **Administrator Command Center:** User role/activation management, fraud alert triage (`OPEN`, `INVESTIGATING`, `RESOLVED`, `DISMISSED`), and system audit logs.

---

## Project Structure

```text
fraudguard-ai/
├── frontend/               # React + Vite + Tailwind CSS + Recharts SPA
├── backend/                # FastAPI REST API, SQLAlchemy ORM, JWT & RBAC
│   ├── database/           # Connection & demonstration data seeder
│   ├── models/             # SQL tables (users, transactions, fraud_predictions, fraud_alerts, model_metrics, activity_logs)
│   ├── routes/             # Auth, Predict, Transactions, Dashboard/Analytics, Admin
│   ├── schemas/            # Pydantic validation schemas
│   └── services/           # Auth/bcrypt/JWT + singleton ML predictor wrapper
├── ml/                     # PaySim dataset generator, preprocessing, training, evaluation, inference
│   ├── dataset/            # Synthetic PaySim benchmark generator (or place Kaggle PaySim CSV here)
│   ├── notebooks/          # EDA & Training Jupyter Notebook
│   └── saved_model/        # Serialized Joblib pipeline & evaluation JSON
├── tests/                  # Automated Pytest suite
├── .env.example
├── docker-compose.yml
└── README.md
```

---

## Demonstration Accounts (College Evaluation)

When `SEED_DEMO_DATA=true` and both `DEMO_ADMIN_PASSWORD` and `DEMO_USER_PASSWORD` are set in `.env`, the backend seeds two demonstration accounts and 16 model-scored demonstration transactions (clearly labeled `DEMO` in the UI). No demo accounts or demo transactions are created by default; users can register through the application.

Demo account emails are `admin@fraudguard.demo` and `analyst@fraudguard.demo`. Set unique passwords for both using the environment variables above; never commit `.env`.

---

## Local Setup & Run Instructions

### 1. Environment Configuration
Copy `.env.example` to `.env`, set a unique `JWT_SECRET_KEY` of at least 32 characters, and set `DATABASE_URL` if needed (defaults to local SQLite). For Docker Compose, also set a strong `POSTGRES_PASSWORD`. Demo accounts are optional; set both demo password variables if you want them seeded. Never commit `.env`.

### 2. Machine Learning Pipeline
```bash
# Activate virtual environment
.venv\Scripts\activate

# Optional: Place Kaggle PaySim CSV (`PS_20174392719_1491204394573_log.csv`) in ml/dataset/
# Otherwise, train.py generates the 60,000-row PaySim-schema benchmark automatically.
python ml/train.py
```

### 3. Start Backend API (FastAPI)
```bash
uvicorn backend.main:app --reload --port 8000
```
- Swagger API Docs: `http://localhost:8000/docs`

### 4. Start Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
- Application URL: `http://localhost:5173`

### 5. Run Automated Tests
```bash
pytest tests/test_api_and_ml.py -v
```

---

## Docker Compose Deployment (with PostgreSQL)
```bash
docker-compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5432`
