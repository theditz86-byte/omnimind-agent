FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OMNIMIND_DB_PATH=/data/omnimind.db \
    OMNIMIND_UPLOAD_DIR=/data/uploads \
    PORT=8765

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend
COPY admin-studio ./admin-studio
COPY web-store ./web-store
COPY extension/shared ./extension/shared
COPY extension/libs ./extension/libs

RUN mkdir -p /data/uploads

EXPOSE 8765

CMD ["sh", "-c", "uvicorn main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-8765}"]
