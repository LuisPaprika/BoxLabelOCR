
from paddleocr import PaddleOCR

# Initialize the OCR model
ocr = PaddleOCR(
    use_doc_orientation_classify=False,
    use_doc_unwarping=False,
    use_textline_orientation=False,
    enable_mkldnn=False,
)

# Scan an image
result = ocr.predict("images/sample.jpg")

# Print extracted text
for page in result:
    page.print()
