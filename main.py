# pip install openvino opencv-python-headless pyclipper numpy huggingface_hub   (or onnxruntime instead of openvino)
from huggingface_hub import snapshot_download
snapshot_download("iapp/OpenThai2.2-OCR-Text-20261127", local_dir="OpenThai2.2-OCR-Text")

import sys; sys.path.insert(0, "OpenThai2.2-OCR-Text")
from runtime.line_engine import LineOCR

ocr = LineOCR("OpenThai2.2-OCR-Text", threads=1)
r = ocr.read("images/sample.jpg")          # path, bytes, BGR ndarray or PIL image
print(r["text"])                  # lines in reading order (columns one after another)
r["lines"]                        # [{"text", "confidence", "row", "box"}], boxes in the input image's coordinates