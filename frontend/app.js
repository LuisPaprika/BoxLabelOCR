const imageInput = document.querySelector("#image-input");
const preview = document.querySelector("#preview");
const imageWrap = document.querySelector("#image-wrap");
const canvas = document.querySelector("#boxes");
const context = canvas.getContext("2d");
const imageStage = document.querySelector("#image-stage");
const imagePlaceholder = document.querySelector("#image-placeholder");
const results = document.querySelector("#results");
const statusMessage = document.querySelector("#status");
const wordCount = document.querySelector("#word-count");

let words = [];
let selectedWordIndex = -1;
let currentImageUrl;

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function drawBoxes() {
  if (!preview.naturalWidth) {
    return;
  }

  canvas.width = preview.naturalWidth;
  canvas.height = preview.naturalHeight;
  context.clearRect(0, 0, canvas.width, canvas.height);

  words.forEach((word, index) => {
    const points = word.box;
    if (!Array.isArray(points) || points.length < 3) {
      return;
    }

    const selected = index === selectedWordIndex;
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (const point of points.slice(1)) {
      context.lineTo(point[0], point[1]);
    }
    context.closePath();
    context.fillStyle = selected ? "rgba(255, 157, 46, 0.3)" : "rgba(54, 194, 146, 0.12)";
    context.strokeStyle = selected ? "#ff8a00" : "#20a879";
    context.lineWidth = Math.max(2, canvas.width / 700);
    context.fill();
    context.stroke();
  });
}

function renderWords() {
  results.replaceChildren();
  wordCount.textContent = `${words.length} ${words.length === 1 ? "word" : "words"}`;

  if (words.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-message";
    emptyMessage.textContent = "No words were detected in this image.";
    results.append(emptyMessage);
    drawBoxes();
    return;
  }

  words.forEach((word, index) => {
    const button = document.createElement("button");
    button.className = "word-chip";
    button.type = "button";
    button.setAttribute("aria-pressed", String(index === selectedWordIndex));
    if (index === selectedWordIndex) {
      button.classList.add("selected");
    }

    const text = document.createElement("span");
    text.textContent = word.text;
    const confidence = document.createElement("span");
    confidence.className = "confidence";
    confidence.textContent = `${Math.round(word.confidence * 100)}% confidence`;
    button.append(text, confidence);
    button.addEventListener("click", () => {
      selectedWordIndex = index;
      renderWords();
    });
    results.append(button);
  });

  drawBoxes();
}

async function uploadImage(file) {
  if (currentImageUrl) {
    URL.revokeObjectURL(currentImageUrl);
  }
  currentImageUrl = URL.createObjectURL(file);
  preview.src = currentImageUrl;
  imageWrap.hidden = false;
  imagePlaceholder.hidden = true;
  imageStage.classList.remove("empty");
  words = [];
  selectedWordIndex = -1;
  renderWords();

  const formData = new FormData();
  formData.append("image", file);
  setStatus("Recognizing words... The first request may take a little longer while the model loads.");

  try {
    const response = await fetch("/api/ocr", { method: "POST", body: formData });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `OCR request failed (${response.status}).`);
    }

    words = data.words || [];
    selectedWordIndex = -1;
    renderWords();
    setStatus(words.length ? "Recognition complete. Select a word to highlight its location." : "Recognition complete.");
  } catch (error) {
    words = [];
    renderWords();
    setStatus(error.message || "Could not process this image.", true);
  }
}

preview.addEventListener("load", drawBoxes);
imageInput.addEventListener("change", () => {
  const [file] = imageInput.files;
  if (file) {
    uploadImage(file);
  }
  imageInput.value = "";
});
