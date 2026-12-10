from functools import lru_cache
from pathlib import Path
import sys

import cv2
import numpy as np
from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import RequestEntityTooLarge
from huggingface_hub import snapshot_download


PROJECT_ROOT = Path(__file__).resolve().parents[1]
FRONTEND_DIR = PROJECT_ROOT / "frontend"
MODEL_DIR = PROJECT_ROOT / "OpenThai2.2-OCR-Text"
MODEL_ID = "iapp/OpenThai2.2-OCR-Text-20261127"
MAX_UPLOAD_BYTES = 15 * 1024 * 1024

app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="/static")
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES


@lru_cache(maxsize=1)
def get_ocr_engine():
    if not (MODEL_DIR / "det.onnx").is_file():
        snapshot_download(repo_id=MODEL_ID, local_dir=str(MODEL_DIR))

    model_path = str(MODEL_DIR)
    if model_path not in sys.path:
        sys.path.insert(0, model_path)

    from runtime.line_engine import LineOCR

    return LineOCR(model_path, threads=1)


@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.errorhandler(RequestEntityTooLarge)
def upload_too_large(_error):
    return jsonify({"error": "Image is too large. Maximum upload size is 15 MB."}), 413


@app.post("/api/ocr")
def recognize_image():
    uploaded = request.files.get("image")
    if uploaded is None or not uploaded.filename:
        return jsonify({"error": "Choose an image to upload."}), 400

    image_bytes = uploaded.read()
    if not image_bytes:
        return jsonify({"error": "The uploaded file is empty."}), 400

    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return jsonify({"error": "The uploaded file is not a supported image."}), 400

    result = get_ocr_engine().read(image)
    words = []
    for line in result["lines"]:
        line_words = line.get("words") or [
            {
                "text": line["text"],
                "confidence": line["confidence"],
                "box": line["box"],
            }
        ]
        words.extend(
            {
                "text": word["text"],
                "confidence": word["confidence"],
                "box": word["box"],
            }
            for word in line_words
            if word["text"].strip()
        )

    return jsonify({"text": result["text"], "words": words})
