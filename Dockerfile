# Leader Hub web app in a container (docker compose up --build).
# Without the OCR and audio tools: run make ingest on the host for scans, images and recordings.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY src ./src
COPY web ./web
COPY config ./config
COPY pipelines ./pipelines
COPY prototypes ./prototypes
COPY .env.example ./

EXPOSE 8000
# 0.0.0.0 so Docker can reach the server; docker-compose.yml publishes it on this computer only.
CMD ["python", "web/server.py", "--host", "0.0.0.0", "--port", "8000"]
