FROM python:3.12-slim

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY ml ./ml
COPY backend ./backend

# Reuse pre-trained artifact if present to keep cloud builds fast & memory-safe
RUN if [ ! -f ml/saved_model/fraud_pipeline.joblib ]; then python ml/train.py; fi

EXPOSE 8000
CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers"]
