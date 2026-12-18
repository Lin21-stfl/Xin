FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/*.py backend/schema.sql ./
CMD ["python","-m","uvicorn","app:app","--host","0.0.0.0","--port","8000","--workers","1","--no-access-log","--forwarded-allow-ips","*"]
