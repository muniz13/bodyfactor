/* =========================================================
   Body Factor · vitrine 3D: o pote gira em cima do pedestal
   ---------------------------------------------------------
   Arrastar (mouse ou dedo) gira o pote no eixo vertical em tempo
   real, com inércia. Parado, ele gira devagar sozinho.
   Ouve "bf:produto" (js/main.js) para trocar linha/fórmula.
   ========================================================= */
import * as THREE from "three";
import { RoomEnvironment } from "../assets/vendor/RoomEnvironment.js";
import { buildJar, radialTexture } from "./pote3d.js";

const BF = window.BF;
const root = document.documentElement;
const stage = document.querySelector(".stage");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mobile = innerWidth < 760;

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); }
catch (e) { console.warn("WebGL indisponível: a vitrine fica com as fotos.", e); root.classList.remove("has-3d"); }

if (renderer && BF) {
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", "Pote em 3D. Arraste para girar.");
  canvas.setAttribute("role", "img");
  stage.insertBefore(canvas, stage.querySelector(".stage__hint"));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .75;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-2.5, 3, 4);
  const rim = new THREE.DirectionalLight(0xffe2a8, 1.3); rim.position.set(3, 1.5, -3);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, .25));

  const camera = new THREE.PerspectiveCamera(24, 4 / 5, .1, 50);
  const pivot = new THREE.Group();
  scene.add(pivot);

  /* pedestal: disco preto brilhante com aro de luz dourada */
  const PED_R = .82, PED_H = .13;
  const ped = new THREE.Group();
  ped.add(new THREE.Mesh(new THREE.CylinderGeometry(PED_R, PED_R * 1.04, PED_H, 128),
    new THREE.MeshPhysicalMaterial({ color: 0x0c0a07, metalness: .6, roughness: .28, clearcoat: 1, clearcoatRoughness: .1 })));
  ped.children[0].position.y = -PED_H / 2;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PED_R, .007, 8, 160), ringMat);
  ring.rotation.x = Math.PI / 2; ped.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(PED_R * 1.04, .004, 8, 160), new THREE.MeshBasicMaterial({ color: 0xb07d22, transparent: true, opacity: .6 }));
  ring2.rotation.x = Math.PI / 2; ring2.position.y = -PED_H; ped.add(ring2);
  // brilho no chão e sombra do pote
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: radialTexture("rgba(255,210,130,.55)", "rgba(226,176,74,.16)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = -PED_H - .003; glow.scale.setScalar(PED_R * 3.1);   // cabe dentro do quadro: sem corte seco na borda
  ped.add(glow);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, opacity: .75 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .002; shadow.scale.setScalar(1.6);
  ped.add(shadow);
  scene.add(ped);

  /* ---------- estado da rotação ---------- */
  const st = { rot: 0, vel: 0, drag: false, lastX: 0, lastT: 0, touched: -1e9, live: -1, height: 1.95 };
  const AUTO = reduced ? 0 : .42;
  const cache = new Map();

  function size() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // enquadra pote + pedestal, câmera um pouco acima
    const H = st.height + PED_H + .5;
    const fov = THREE.MathUtils.degToRad(camera.fov);
    let dist = (H / 2) / Math.tan(fov / 2);
    dist = Math.max(dist, (PED_R * 2.3 / 2) / (Math.tan(fov / 2) * camera.aspect));
    const cy = st.height / 2 - PED_H / 2;
    camera.position.set(0, cy + dist * .2, dist);
    camera.lookAt(0, cy - .04, 0);
    camera.updateProjectionMatrix();
  }

  /* ---------- troca de produto ---------- */
  let token = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function show(i, entrance = true) {
    const my = ++token;
    const first = st.live < 0;
    canvas.classList.add("is-swap");
    let model;
    try { [model] = await Promise.all([getModel(i), wait(first ? 0 : 190)]); }
    catch (e) {
      console.warn("Não foi possível montar o pote 3D.", e);
      if (my === token) { canvas.classList.remove("is-on"); stage.classList.add("is-fallback"); }
      return;
    }
    if (my !== token) return;
    stage.classList.remove("is-fallback");
    renderer.initTexture(model.tex);
    pivot.clear();
    pivot.add(model.group);
    st.height = model.height;
    st.live = i;
    size();
    if (entrance && !reduced) { st.rot = -2; st.vel = 5.2; } else { st.rot = 0; st.vel = 0; }
    st.touched = performance.now();
    renderer.render(scene, camera);
    canvas.classList.add("is-on");
    canvas.classList.remove("is-swap");
    preload(i);
  }

  /* deixa prontos a fórmula vizinha e a mesma fórmula nas outras linhas */
  function preload(i) {
    const nF = BF.FORMULAS.length, line = Math.floor(i / nF), f = i % nF;
    const list = [line * nF + (f + 1) % nF, line * nF + (f - 1 + nF) % nF,
      ...BF.LINE_IDS.map((_, l) => l * nF + f)].filter(k => !cache.has(k));
    (async () => { for (const k of list) { await getModel(k).catch(() => {}); await wait(60); } })();
    // libera a memória dos potes longe do atual
    if (cache.size > 16) for (const [k, job] of cache) {
      if (k === i || list.includes(k)) continue;
      job.then(m => { if (st.live !== k) m.dispose(); }).catch(() => {});
      cache.delete(k);
      if (cache.size <= 12) break;
    }
  }
  function getModel(i) {
    if (!cache.has(i)) {
      const job = buildJar(renderer, BF.PRODUCTS[i], BF, { texW: mobile ? 1536 : 2048 });
      job.catch(() => cache.delete(i));
      cache.set(i, job);
    }
    return cache.get(i);
  }

  /* ---------- loop ---------- */
  let visible = true, last = performance.now();
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: "100px" }).observe(stage);
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(.25, (now - last) / 1000); last = now;
    if (!visible || st.live < 0) return;
    if (!st.drag) {
      st.rot += st.vel * dt;
      const target = now - st.touched > 1800 ? AUTO : 0;
      st.vel += (target - st.vel) * (1 - Math.exp(-dt * 2.6));
    }
    pivot.rotation.y = st.rot;
    ringMat.color.setHSL(.11, .9, .72 + Math.sin(now / 900) * .06);   // aro "respira"
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);

  /* ---------- arrastar = girar ---------- */
  const SENS = () => (Math.PI * 2) / (canvas.clientWidth * 1.7);
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    st.drag = true; st.vel = 0; st.lastX = e.clientX; st.lastT = performance.now();
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("is-drag");
  });
  canvas.addEventListener("pointermove", e => {
    if (!st.drag) return;
    const now = performance.now();
    const d = (e.clientX - st.lastX) * SENS();
    st.rot += d;
    const dt = Math.max(1, now - st.lastT) / 1000;
    st.vel = st.vel * .6 + (d / dt) * .4;
    st.lastX = e.clientX; st.lastT = now; st.touched = now;
  });
  const up = () => {
    if (!st.drag) return;
    st.drag = false; st.touched = performance.now();
    if (performance.now() - st.lastT > 90) st.vel = 0;
    st.vel = THREE.MathUtils.clamp(st.vel, -14, 14);
    canvas.classList.remove("is-drag");
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("lostpointercapture", up);

  document.addEventListener("bf:produto", e => show(e.detail.idx));
  new ResizeObserver(size).observe(stage);
  show(BF.idx, false);

  window.__bf3d = {
    get rotation() { return pivot.rotation.y; },
    get live() { return st.live; },
    get autoSpeed() { return AUTO; },
    get dragging() { return st.drag; }
  };
}
