// Passport Viewer: open an issued passport file and view it in 3D.

const FILE_FORMAT = "passport/1";

// Until a file is opened, show a plain cover.
CONFIG.emblem = "none";

const holder = {};
let photo = null;

drawCovers();
drawDataPage(holder, photo);

const passport = createPassportScene({
  canvas: document.getElementById("stage"),
  openButton: document.getElementById("open-button"),
  flipButton: document.getElementById("flip-button"),
});

const status = document.getElementById("load-status");

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function openPassportFile(file) {
  const passportFile = JSON.parse(await file.text());
  if (!passportFile || passportFile.format !== FILE_FORMAT) throw new Error("Not a passport file");

  // Take the issuing office's design and the holder's details from the file.
  Object.assign(CONFIG, passportFile.config || {});
  for (const key of Object.keys(holder)) delete holder[key];
  Object.assign(holder, passportFile.data || {});

  // Only accept embedded images, never links to elsewhere.
  const photoSource = passportFile.photo;
  photo = typeof photoSource === "string" && photoSource.startsWith("data:image/")
    ? await loadImage(photoSource)
    : null;

  await loadEmblem(CONFIG.emblemSvg);
  drawCovers();
  drawDataPage(holder, photo);
  passport.refreshCovers();
  passport.refreshDataPage();
}

document.getElementById("passport-file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    await openPassportFile(file);
    const name = [holder.given, holder.surname].filter(Boolean).join(" ");
    status.textContent = `Showing the passport of ${name}.`;
    if (!passport.isOpen) passport.setOpen(true);
  } catch {
    status.textContent = "That file isn’t a passport file. Ask the issuing office to send it again.";
  }
});
