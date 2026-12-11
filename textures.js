// Draws the passport's printed surfaces onto 2D canvases.
// The 3D scene wraps these canvases onto the booklet as textures.

const PAGE_WIDTH = 704;
const PAGE_HEIGHT = 1000;
const SERIF = "Spectral, Georgia, serif";
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const pageCanvases = {
  cover: makeCanvas(PAGE_WIDTH, PAGE_HEIGHT),
  inside: makeCanvas(PAGE_WIDTH, PAGE_HEIGHT),
  data: makeCanvas(PAGE_WIDTH, PAGE_HEIGHT),
};

// "1992-04-18" → "18 APR 1992"
function formatDate(isoDate) {
  if (!isoDate) return "";
  return `${isoDate.slice(8, 10)} ${MONTHS[Number(isoDate.slice(5, 7)) - 1]} ${isoDate.slice(0, 4)}`;
}

// ---------- Emblem ----------

let emblemImage = null;

// Loads CONFIG.emblemSvg as an image. Resolves either way; on failure
// the built-in emblem is used instead.
function loadEmblem(svgText) {
  emblemImage = null;
  if (typeof svgText !== "string" || !svgText.trim()) return Promise.resolve();

  const svg = new DOMParser().parseFromString(svgText.trim(), "image/svg+xml").documentElement;
  if (svg.nodeName !== "svg") return Promise.resolve();

  // Browsers need an explicit size to rasterize an SVG image.
  const viewBox = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
  svg.setAttribute("width", viewBox[2] || parseFloat(svg.getAttribute("width")) || 100);
  svg.setAttribute("height", viewBox[3] || parseFloat(svg.getAttribute("height")) || 100);

  const source = new XMLSerializer().serializeToString(svg);
  const image = new Image();

  return new Promise((resolve) => {
    image.onload = () => {
      emblemImage = image;
      resolve();
    };
    image.onerror = () => resolve();
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(source);
  });
}

function drawSvgEmblem(g, x, y, radius, color) {
  const box = radius * 1.8;
  const naturalW = emblemImage.naturalWidth || 1;
  const naturalH = emblemImage.naturalHeight || 1;
  const scale = box / Math.max(naturalW, naturalH);
  const w = Math.ceil(naturalW * scale);
  const h = Math.ceil(naturalH * scale);

  if (!CONFIG.foilTint) {
    g.drawImage(emblemImage, x - w / 2, y - h / 2, w, h);
    return;
  }

  // Keep the emblem's shape but paint it in a single color.
  const tinted = makeCanvas(w, h);
  const t = tinted.getContext("2d");
  t.drawImage(emblemImage, 0, 0, w, h);
  t.globalCompositeOperation = "source-in";
  t.fillStyle = color;
  t.fillRect(0, 0, w, h);
  g.drawImage(tinted, x - w / 2, y - h / 2);
}

function drawEmblem(g, x, y, radius, color) {
  if (emblemImage) return drawSvgEmblem(g, x, y, radius, color);
  if (CONFIG.emblem === "none") return;

  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 3;

  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.stroke();

  if (CONFIG.emblem === "sun") {
    g.beginPath();
    g.arc(x, y, radius * 0.38, 0, Math.PI * 2);
    g.fill();

    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      g.beginPath();
      g.moveTo(x + Math.cos(angle) * radius * 0.5, y + Math.sin(angle) * radius * 0.5);
      g.lineTo(x + Math.cos(angle) * radius * 0.85, y + Math.sin(angle) * radius * 0.85);
      g.stroke();
    }
  }

  if (CONFIG.emblem === "star") {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const reach = i % 2 ? radius * 0.35 : radius * 0.8;
      g.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    g.closePath();
    g.fill();
  }
}

// ---------- Backgrounds ----------

// Wavy security-print lines across the page.
function drawGuilloche(g) {
  g.fillStyle = CONFIG.paper;
  g.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  g.strokeStyle = CONFIG.pattern;
  g.globalAlpha = 0.25;
  g.lineWidth = 1;

  for (let line = 0; line < 26; line++) {
    g.beginPath();
    for (let x = 0; x <= PAGE_WIDTH; x += 6) {
      const y = (line * PAGE_HEIGHT) / 24 + Math.sin(x / 38 + line) * 14 + Math.sin(x / 11 + line * 2) * 4;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }

  g.globalAlpha = 1;
}

// ---------- Covers ----------

function drawCovers() {
  drawOutsideCover(pageCanvases.cover.getContext("2d"));
  drawInsideCover(pageCanvases.inside.getContext("2d"));
}

function drawOutsideCover(g) {
  const centerX = PAGE_WIDTH / 2;

  g.fillStyle = CONFIG.coverColor;
  g.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  g.fillStyle = CONFIG.foil;
  g.textAlign = "center";
  g.font = `600 40px ${SERIF}`;
  g.fillText(CONFIG.country.toUpperCase(), centerX, 170);

  drawEmblem(g, centerX, 430, 130, CONFIG.foil);

  g.fillStyle = CONFIG.foil;
  g.font = `600 58px ${SERIF}`;
  g.fillText(CONFIG.title.toUpperCase(), centerX, 690);

  // Biometric chip symbol
  g.strokeStyle = CONFIG.foil;
  g.lineWidth = 3;
  g.strokeRect(centerX - 36, 830, 72, 46);
  g.beginPath();
  g.arc(centerX, 853, 13, 0, Math.PI * 2);
  g.stroke();
}

function drawInsideCover(g) {
  const centerX = PAGE_WIDTH / 2;

  drawGuilloche(g);
  drawEmblem(g, centerX, 300, 110, CONFIG.pattern);

  const lines = [
    "The " + CONFIG.authority,
    "of the " + CONFIG.country,
    "requests all whom it may concern",
    "to permit the bearer to pass freely",
    "and to afford them every assistance.",
  ];

  g.fillStyle = "#2a3446";
  g.textAlign = "center";
  g.font = `28px ${SERIF}`;
  lines.forEach((text, i) => g.fillText(text, centerX, 520 + i * 44));
}

// ---------- Data page ----------

function drawDataPage(holder, photo, emptyPhotoText = "No photo") {
  const g = pageCanvases.data.getContext("2d");
  drawGuilloche(g);
  g.textAlign = "left";

  // Header band
  g.fillStyle = CONFIG.coverColor;
  g.fillRect(0, 0, PAGE_WIDTH, 80);
  g.fillStyle = CONFIG.foil;
  g.font = `600 30px ${SERIF}`;
  g.fillText(`${CONFIG.title.toUpperCase()} · ${CONFIG.country.toUpperCase()}`, 30, 52);

  const field = (label, value, x, y) => {
    g.fillStyle = "#5b6578";
    g.font = `17px ${SERIF}`;
    g.fillText(label, x, y);
    g.fillStyle = "#141a26";
    g.font = `600 26px ${SERIF}`;
    g.fillText(String(value || "").toUpperCase(), x, y + 30);
  };

  field("Type", "P", 30, 120);
  field("Code", CONFIG.code, 120, 120);
  field("Passport no.", holder.number, 300, 120);

  drawHolderPhoto(g, photo, emptyPhotoText);

  const details = [
    ["Surname", holder.surname],
    ["Given names", holder.given],
    ["Nationality", holder.nationality],
    ["Date of birth", formatDate(holder.dob)],
    ["Sex", holder.sex],
    ["Place of birth", holder.pob],
    ["Date of issue", formatDate(holder.issue)],
    ["Date of expiry", formatDate(holder.expiry)],
    ["Authority", CONFIG.authority],
  ];
  details.forEach(([label, value], i) => field(label, value, 310, 180 + i * 70));

  // Signature line
  g.strokeStyle = "#5b6578";
  g.beginPath();
  g.moveTo(30, 790);
  g.lineTo(280, 790);
  g.stroke();
  g.fillStyle = "#5b6578";
  g.font = `17px ${SERIF}`;
  g.fillText("Holder’s signature", 30, 812);

  if (CONFIG.specimen) drawSpecimenMark(g);
  drawMrz(g, holder);
}

function drawHolderPhoto(g, photo, emptyPhotoText) {
  const box = { x: 30, y: 180, w: 250, h: 320 };

  g.fillStyle = "#cfd5de";
  g.fillRect(box.x, box.y, box.w, box.h);

  if (!photo) {
    g.fillStyle = "#5b6578";
    g.font = `22px ${SERIF}`;
    g.textAlign = "center";
    g.fillText(emptyPhotoText, box.x + box.w / 2, box.y + box.h / 2);
    g.textAlign = "left";
    return;
  }

  // Crop to fill the box
  const scale = Math.max(box.w / photo.width, box.h / photo.height);
  const w = photo.width * scale;
  const h = photo.height * scale;
  g.save();
  g.beginPath();
  g.rect(box.x, box.y, box.w, box.h);
  g.clip();
  g.drawImage(photo, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
  g.restore();

  // Faded "ghost" copy of the portrait, as on real data pages
  g.globalAlpha = 0.22;
  g.filter = "grayscale(1)";
  g.drawImage(photo, 90, 560, 130, 165);
  g.filter = "none";
  g.globalAlpha = 1;
}

function drawSpecimenMark(g) {
  g.save();
  g.translate(PAGE_WIDTH / 2, 520);
  g.rotate(-0.5);
  g.fillStyle = "rgba(180, 40, 40, 0.16)";
  g.font = `600 120px ${SERIF}`;
  g.textAlign = "center";
  g.fillText("SPECIMEN", 0, 0);
  g.restore();
}

function drawMrz(g, holder) {
  g.fillStyle = "#fbfbf7";
  g.fillRect(0, 850, PAGE_WIDTH, 150);

  g.fillStyle = "#111";
  g.font = "600 25px 'OCR B', 'OCR-B', 'Courier New', monospace";
  g.textAlign = "left";
  buildMrz(holder).forEach((line, i) => g.fillText(line, 22, 905 + i * 48));
}
