FROM python:3.13-slim
RUN pip install --no-cache-dir "markitdown[pdf]==0.1.9" && useradd -u 10001 -m app
COPY app.py /app/app.py
USER app
EXPOSE 8090
CMD ["python", "/app/app.py"]
