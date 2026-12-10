# BoxLabelOCR

Local OCR website with a Flask API backend and a separate HTML/CSS/JavaScript
frontend. Upload an image to see detected words; select a word to highlight its
location in the image. Uploaded files are processed in memory and are not saved.

## Run locally

From the project folder, install the Python dependencies and start the website:

```powershell
python -m pip install -r requirements.txt
python main.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser. The first
OCR request downloads the model from Hugging Face if it is not already present,
so an internet connection is needed on first use.

The backend is in `backend/`; the browser UI is in `frontend/`.

