// The 3D booklet: a back cover, a block of pages with the data page on top,
// and a front cover hinged at the spine so it can swing open.

const BOOK = {
  width: 0.88,
  height: 1.25,
  coverThickness: 0.014,
  pagesThickness: 0.05,
};

function createPassportScene({ canvas, openButton, flipButton }) {
  // ---------- Renderer, camera, lights ----------

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.z = 3.4;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.9));
  const keyLight = new THREE.DirectionalLight(0xffffff, 0.8);
  keyLight.position.set(2, 3, 4);
  scene.add(keyLight);

  // ---------- Materials ----------

  const makeTexture = (source) => {
    const texture = new THREE.CanvasTexture(source);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 8;
    return texture;
  };
  const material = (options) => new THREE.MeshStandardMaterial({ roughness: 0.65, ...options });

  const coverTexture = makeTexture(pageCanvases.cover);
  const insideTexture = makeTexture(pageCanvases.inside);
  const dataTexture = makeTexture(pageCanvases.data);

  const coverEdge = material({ color: CONFIG.coverColor });
  const paper = material({ color: 0xf3f1ea, roughness: 0.9 });

  // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
  const box = (w, h, d, front, back) =>
    new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [coverEdge, coverEdge, coverEdge, coverEdge, front, back]);

  // ---------- Booklet ----------

  const { width: W, height: H, coverThickness: T, pagesThickness: P } = BOOK;
  const root = new THREE.Group();
  const book = new THREE.Group();
  root.add(book);
  scene.add(root);

  const backCover = box(W, H, T, coverEdge, coverEdge);
  backCover.position.set(W / 2, 0, T / 2);
  book.add(backCover);

  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.012, H - 0.012, P),
    [paper, paper, paper, paper, material({ map: dataTexture, roughness: 0.5 }), paper]
  );
  pages.position.set(W / 2, 0, T + P / 2);
  book.add(pages);

  // The front cover rotates around the spine (x = 0).
  const hinge = new THREE.Group();
  hinge.position.z = T + P + T / 2;
  book.add(hinge);

  const frontCover = box(
    W, H, T,
    material({ map: coverTexture, roughness: 0.55, metalness: 0.15 }),
    material({ map: insideTexture, roughness: 0.9 })
  );
  frontCover.position.x = W / 2;
  hinge.add(frontCover);

  // ---------- Interaction ----------

  const view = {
    open: false,
    openProgress: 0,
    rotationX: 0,
    rotationY: 0,
    targetX: -0.15,
    targetY: 0.35,
    drag: null,
  };

  function setOpen(open) {
    view.open = open;
    openButton.textContent = open ? "Close passport" : "Open passport";
    if (open) {
      view.targetX = 0;
      view.targetY = 0;
    }
  }

  openButton.addEventListener("click", () => setOpen(!view.open));
  flipButton.addEventListener("click", () => (view.targetY += Math.PI));
  canvas.addEventListener("dblclick", () => setOpen(!view.open));

  canvas.addEventListener("pointerdown", (event) => {
    view.drag = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!view.drag) return;
    view.targetY += (event.clientX - view.drag.x) * 0.01;
    view.targetX = THREE.MathUtils.clamp(view.targetX + (event.clientY - view.drag.y) * 0.01, -1.2, 1.2);
    view.drag = { x: event.clientX, y: event.clientY };
  });

  canvas.addEventListener("pointerup", () => {
    view.drag = null;
    canvas.style.cursor = "grab";
  });

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      camera.position.z = THREE.MathUtils.clamp(camera.position.z + event.deltaY * 0.002, 1.6, 6);
    },
    { passive: false }
  );

  // ---------- Sizing and animation ----------

  function resize() {
    const { width, height } = canvas.parentElement.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const smoothstep = (t) => t * t * (3 - 2 * t);

  function animate(time) {
    const target = view.open ? 1 : 0;
    view.openProgress += (target - view.openProgress) * (reducedMotion ? 1 : 0.07);
    const eased = smoothstep(view.openProgress);

    // Swing the cover over the spine and keep the booklet centered.
    hinge.rotation.y = -Math.PI * eased;
    book.position.x = (-W / 2) * (1 - eased);

    view.rotationX += (view.targetX - view.rotationX) * 0.1;
    view.rotationY += (view.targetY - view.rotationY) * 0.1;
    const sway = view.drag || reducedMotion ? 0 : Math.sin(time / 1700) * 0.03;
    root.rotation.set(view.rotationX + sway, view.rotationY, 0);

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  // ---------- Public API ----------

  return {
    setOpen,
    get isOpen() {
      return view.open;
    },
    refreshCovers() {
      coverEdge.color.set(CONFIG.coverColor);
      coverTexture.needsUpdate = true;
      insideTexture.needsUpdate = true;
    },
    refreshDataPage() {
      dataTexture.needsUpdate = true;
    },
  };
}
