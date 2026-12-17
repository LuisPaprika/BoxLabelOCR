const imageInput = document.querySelector("#image-input");
const preview = document.querySelector("#preview");
const imageWrap = document.querySelector("#image-wrap");
const canvas = document.querySelector("#boxes");
const context = canvas.getContext("2d");
const imageStage = document.querySelector("#image-stage");
const imagePlaceholder = document.querySelector("#image-placeholder");
const pageSelector = document.querySelector("#page-selector");
const pageText = document.querySelector("#page-text");
const pageLabel = document.querySelector("#page-label");
const pageInfo = document.querySelector("#page-info");
const wordList = document.querySelector("#word-list");
const wordCount = document.querySelector("#word-count");
const confidenceSlider = document.querySelector("#confidence-slider");
const confidenceValue = document.querySelector("#confidence-value");
const statusMessage = document.querySelector("#status");

let pages = [];
let currentPageIndex = 0;
let words = [];
let selectedWordIndex = -1;

function getVisibleWords() {
  const minimumConfidence = Number(confidenceSlider.value) / 100;
  return words
    .map((word, index) => ({ word, index }))
    .filter(({ word }) => word.confidence >= minimumConfidence);
}

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function drawBoxes() {
  if (!preview.naturalWidth) {
    return;
  }

  const visibleWords = getVisibleWords();
  canvas.width = preview.naturalWidth;
  canvas.height = preview.naturalHeight;
  context.clearRect(0, 0, canvas.width, canvas.height);

  visibleWords.forEach(({ word, index }) => {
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
  wordList.replaceChildren();
  const visibleWords = getVisibleWords();
  wordCount.textContent = words.length
    ? `${visibleWords.length} of ${words.length} shown`
    : "0 words";

  const page = pages[currentPageIndex];
  if (!page || page.status !== "complete" || words.length === 0 || visibleWords.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-message";
    emptyMessage.textContent = page && page.status === "error"
      ? "Words could not be detected on this page."
      : page && page.status === "complete"
        ? words.length === 0
          ? "No words were detected on this page."
          : "No words meet this confidence threshold."
        : "Detected words will appear here after scanning.";
    wordList.append(emptyMessage);
    selectedWordIndex = -1;
    drawBoxes();
    return;
  }

  if (!visibleWords.some(({ index }) => index === selectedWordIndex)) {
    selectedWordIndex = -1;
  }

  visibleWords.forEach(({ word, index }) => {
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
    confidence.textContent = `${(word.confidence * 100).toFixed(1)}% confidence`;
    button.append(text, confidence);
    button.addEventListener("click", () => {
      selectedWordIndex = index;
      renderWords();
      drawBoxes();
    });
    wordList.append(button);
  });
  drawBoxes();
}

function renderPageSelector() {
  pageSelector.replaceChildren();
  pageSelector.hidden = pages.length < 2;

  pages.forEach((page, index) => {
    const button = document.createElement("button");
    button.className = "page-button";
    button.type = "button";
    button.textContent = `Page ${index + 1}`;
    button.title = `${page.file.name} - ${page.status}`;
    button.setAttribute("aria-label", `Page ${index + 1}: ${page.file.name}, ${page.status}`);
    button.setAttribute("aria-pressed", String(index === currentPageIndex));
    if (index === currentPageIndex) {
      button.classList.add("active");
    }
    if (page.status === "complete") {
      button.classList.add("complete");
    } else if (page.status === "processing") {
      button.classList.add("processing");
    } else if (page.status === "error") {
      button.classList.add("failed");
    }

    button.addEventListener("click", () => {
      currentPageIndex = index;
      selectedWordIndex = -1;
      renderPageSelector();
      renderCurrentPage();
    });
    pageSelector.append(button);
  });
}

function renderCurrentPage() {
  const page = pages[currentPageIndex];
  if (!page) {
    imageWrap.hidden = true;
    imagePlaceholder.hidden = false;
    imageStage.classList.add("empty");
    pageLabel.textContent = "";
    pageInfo.textContent = "";
    pageText.value = "";
    words = [];
    selectedWordIndex = -1;
    renderWords();
    return;
  }

  words = page.words;
  selectedWordIndex = -1;
  pageLabel.textContent = `Page ${currentPageIndex + 1} of ${pages.length}: ${page.file.name}`;
  pageText.value = page.status === "complete"
    ? page.text || "No text was detected on this page."
    : page.status === "error"
      ? `OCR failed: ${page.error}`
      : page.status === "processing"
        ? "Scanning this page..."
        : "Waiting to scan this page...";
  pageInfo.textContent = page.status === "complete"
    ? `${page.words.length} regions · ${page.elapsedSeconds} seconds`
    : page.status === "error"
      ? `Failed after ${page.elapsedSeconds} seconds`
      : page.status === "processing"
        ? "Scanning..."
        : "Waiting";
  preview.alt = page.file.name;
  imageWrap.hidden = false;
  imagePlaceholder.hidden = true;
  imageStage.classList.remove("empty");
  if (preview.src !== page.imageUrl) {
    canvas.width = 0;
    canvas.height = 0;
    preview.src = page.imageUrl;
  } else {
    drawBoxes();
  }
  renderWords();
}

async function uploadImages(files) {
  pages.forEach((page) => URL.revokeObjectURL(page.imageUrl));
  pages = files.map((file) => ({
    file,
    imageUrl: URL.createObjectURL(file),
    text: "",
    words: [],
    status: "waiting",
    elapsedSeconds: "0.00",
    error: "",
  }));
  currentPageIndex = 0;
  imageInput.disabled = true;
  renderPageSelector();
  renderCurrentPage();

  const batchStartedAt = performance.now();
  let failedCount = 0;
  try {
    for (const [index, page] of pages.entries()) {
      page.status = "processing";
      renderPageSelector();
      if (currentPageIndex === index) {
        renderCurrentPage();
      }
      setStatus(`Scanning page ${index + 1} of ${pages.length}...`);

      const formData = new FormData();
      formData.append("image", page.file);
      const startedAt = performance.now();
      try {
        const response = await fetch("/api/ocr", { method: "POST", body: formData });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || `OCR request failed (${response.status}).`);
        }

        page.text = data.text || "";
        page.words = data.words || [];
        page.elapsedSeconds = ((performance.now() - startedAt) / 1000).toFixed(2);
        page.status = "complete";
      } catch (error) {
        page.elapsedSeconds = ((performance.now() - startedAt) / 1000).toFixed(2);
        page.error = error.message || "Unknown error.";
        page.status = "error";
        failedCount += 1;
      }

      renderPageSelector();
      if (currentPageIndex === index) {
        renderCurrentPage();
      }
    }
  } finally {
    imageInput.disabled = false;
  }

  const elapsedSeconds = ((performance.now() - batchStartedAt) / 1000).toFixed(2);
  const completedCount = pages.length - failedCount;
  setStatus(failedCount
    ? `${completedCount} of ${pages.length} pages scanned; ${failedCount} failed. Total time: ${elapsedSeconds} seconds.`
    : `All ${pages.length} pages scanned in ${elapsedSeconds} seconds.`);
}

preview.addEventListener("load", drawBoxes);
imageInput.addEventListener("change", () => {
  const files = Array.from(imageInput.files || []);
  if (files.length) {
    uploadImages(files);
  }
  imageInput.value = "";
});

confidenceSlider.addEventListener("input", () => {
  confidenceValue.value = `${confidenceSlider.value}%`;
  renderWords();
});
