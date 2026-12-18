/* =========================================================
   Body Factor · construtor do pote 3D (Three.js r170)
   ---------------------------------------------------------
   Os 40 potes usam o mesmo modelo. As medidas (em diâmetros)
   saíram dos renders oficiais: corpo h = meta.hd, tampa meta.capH.
   O rótulo da frente foi "desenrolado" das fotos
   (assets/3d/{slug}.webp, ±θ graus da volta). O resto da volta é
   desenhado em canvas: cor de fundo do pote, o padrão de cada linha
   (zebra, faixas, filetes dourados...) e a traseira com os dados.
   ========================================================= */
import * as THREE from "three";

export const META = fetch("assets/3d-meta.json").then(r => r.json());
const fontsReady = Promise.all([
  document.fonts.load('900 40px "Archivo"'),
  document.fonts.load('700 20px "Archivo"'),
  document.fonts.load('400 20px "Archivo"'),
  document.fonts.load('italic 500 40px "Playfair Display"')
]).catch(() => {});

/* estilo de cada linha */
export const STYLE = {
  green:    { dark: true,  ink: "#f1f4f7", accent: "#9bd35a", gloss: true },
  supps:    { dark: true,  ink: "#ffffff", accent: "#f5d531", pattern: "zebra" },
  native:   { dark: false, ink: "#1e4a24", accent: "#4f8f45", pattern: "swoosh" },
  le:       { dark: true,  ink: "#eef0f3", accent: "#d9dde3", pattern: "stripes" },
  clinical: { dark: false, ink: "#6b4a17", accent: "#b8862f", pattern: "gold", metalCap: true }
};

const FOOT = .08, GAP = .006;

export function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
const lathe = (pts, seg = 128) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/* monta o pote de um produto. opts.texW = largura do rótulo (menor no herói/celular) */
export async function buildJar(renderer, p, BF, opts = {}) {
  const meta = await META;
  const m = meta.products[p.slug];
  const S = STYLE[p.line];
  const front = await loadImg(`assets/3d/${p.slug}.webp`);
  await fontsReady;
  const hd = meta.hd, capH = meta.capH, theta = meta.theta;

  const tex = new THREE.CanvasTexture(labelCanvas(p, S, m, front, hd, theta, BF, opts.texW || 2048));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const g = new THREE.Group();
  const r = .5, seg = opts.seg || 160;
  // pé arredondado na cor do pote
  const plain = new THREE.MeshPhysicalMaterial({ color: m.body, roughness: .3, clearcoat: .8, clearcoatRoughness: .2 });
  const foot = [[0, 0]];
  for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 + k / 8 * Math.PI / 2; foot.push([r - FOOT + Math.cos(a) * FOOT, FOOT + Math.sin(a) * FOOT]); }
  g.add(new THREE.Mesh(lathe(foot, seg), plain));
  // corpo com o rótulo (frente em u = 0,5, virada para a câmera)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hd, seg, 1, true, -Math.PI, Math.PI * 2), new THREE.MeshPhysicalMaterial({
    map: tex, roughness: S.gloss ? .22 : (S.dark ? .32 : .36), clearcoat: S.gloss ? 1 : .7, clearcoatRoughness: .14,
    // a foto já traz a luz do render: um pouco de emissão mantém as cores fiéis
    emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: S.dark ? .26 : .12, envMapIntensity: .8
  }));
  body.position.y = FOOT + hd / 2;
  g.add(body);
  // vinco entre corpo e tampa
  const y1 = FOOT + hd;
  const groove = new THREE.Mesh(new THREE.CylinderGeometry(r * .975, r * .975, GAP + .012, 96), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .7 }));
  groove.position.y = y1 + GAP / 2;
  g.add(groove);
  // tampa
  const cap = new THREE.Color(m.cap);
  let capMat;
  if (S.metalCap) capMat = new THREE.MeshPhysicalMaterial({ color: cap.clone().offsetHSL(0, .05, .06), metalness: .95, roughness: .3, clearcoat: .5 });
  else if (p.line === "green") capMat = new THREE.MeshPhysicalMaterial({ color: cap, roughness: .14, clearcoat: 1, clearcoatRoughness: .05, emissive: cap, emissiveIntensity: .22, envMapIntensity: 1.2 });
  else capMat = new THREE.MeshPhysicalMaterial({ color: cap, roughness: .28, clearcoat: 1, clearcoatRoughness: .1 });
  const rr = .06, cy = y1 + GAP;
  const capPts = [[r * .985, 0], [r, .01]];
  capPts.push([r, capH - rr]);
  for (let k = 1; k <= 10; k++) { const a = k / 10 * Math.PI / 2; capPts.push([r - rr + Math.cos(a) * rr, capH - rr + Math.sin(a) * rr]); }
  capPts.push([0, capH]);
  const capMesh = new THREE.Mesh(lathe(capPts, seg), capMat);
  capMesh.position.y = cy;
  g.add(capMesh);

  return { group: g, height: cy + capH, radius: r, tex, dispose() {
    g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    tex.dispose();
  } };
}

/* ---------- rótulo inteiro ---------- */
function labelCanvas(p, S, m, front, hd, theta, BF, TW) {
  const TH = Math.round(TW * hd / Math.PI);
  const c = document.createElement("canvas"); c.width = TW; c.height = TH;
  const x = c.getContext("2d");
  x.fillStyle = m.body; x.fillRect(0, 0, TW, TH);
  const fw = Math.round(TW * (theta / 180));
  const bw = Math.round(TW * .34);
  pattern(x, p, S, m, TW, TH, fw, bw);
  // traseira (centro em u = 0, a emenda: desenha nas duas pontas)
  const back = backPanel(p, S, m, bw, TH, BF);
  x.drawImage(back, -bw / 2, 0); x.drawImage(back, TW - bw / 2, 0);
  // frente desenrolada, bordas esfumadas
  const f = document.createElement("canvas"); f.width = fw; f.height = TH;
  const fx = f.getContext("2d");
  fx.drawImage(front, 0, 0, fw, TH);
  fx.globalCompositeOperation = "destination-in";
  const gr = fx.createLinearGradient(0, 0, fw, 0);
  gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(.08, "#000");
  gr.addColorStop(.92, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)");
  fx.fillStyle = gr; fx.fillRect(0, 0, fw, TH);
  x.drawImage(f, TW / 2 - fw / 2, 0);
  return c;
}

/* padrão de cada linha nas laterais */
function pattern(x, p, S, m, W, H, fw, bw) {
  x.save();
  const s = H / 1030;
  if (S.pattern === "zebra") {                            // Supps: listras orgânicas cinza
    x.strokeStyle = "#3b3b3e"; x.lineCap = "round";
    for (let k = -2; k < 26; k++) {
      x.lineWidth = (14 + (k % 3) * 6) * s;
      x.beginPath();
      for (let yy = -20; yy <= H + 20; yy += 12) {
        const xx = k * 88 * s + Math.sin(yy / (70 * s) + k * 1.7) * 34 * s + Math.sin(yy / (23 * s) + k) * 8 * s;
        yy === -20 ? x.moveTo(xx, yy) : x.lineTo(xx, yy);
      }
      x.stroke();
    }
    // "BODY" vertical gigante, como no rótulo
    x.save(); x.translate(W * .5 + fw * .62, H * .52); x.rotate(Math.PI / 2);
    x.font = `900 ${150 * s}px Archivo, sans-serif`; x.textAlign = "center";
    x.fillStyle = "rgba(160,160,165,.55)"; x.fillText("BODY", 0, 50 * s);
    x.restore();
    x.fillStyle = S.accent; x.fillRect(0, H * .935, W, H * .065);
  }
  if (S.pattern === "stripes") {                          // Limited: faixas diagonais prateadas
    const bands = [[W / 2 + fw / 2, W - bw / 2], [bw / 2, W / 2 - fw / 2]];
    x.fillStyle = "rgba(235,236,238,.92)";
    for (const [a, b] of bands) {
      x.save(); x.beginPath(); x.rect(a, 0, b - a, H); x.clip();
      for (let yy = -H; yy < H * 2; yy += 150 * s) {
        x.beginPath(); x.moveTo(a - 60 * s, yy); x.lineTo(b + 60 * s, yy - 120 * s);
        x.lineTo(b + 60 * s, yy - 120 * s + 46 * s); x.lineTo(a - 60 * s, yy + 46 * s); x.fill();
      }
      x.restore();
    }
  }
  if (S.pattern === "gold") {                             // Clinical: filetes dourados
    const g = x.createLinearGradient(0, 0, W, 0);
    for (let k = 0; k <= 8; k++) g.addColorStop(k / 8, k % 2 ? "#f6dc8c" : "#b07d22");
    x.fillStyle = g;
    x.fillRect(0, H * .9, W, H * .028);
    x.fillRect(0, H * .29, W, H * .008);
  }
  if (S.pattern === "swoosh") {                           // Native: onda verde na base
    const g = x.createLinearGradient(0, H * .85, 0, H);
    g.addColorStop(0, "rgba(79,143,69,0)"); g.addColorStop(.45, "rgba(79,143,69,.85)"); g.addColorStop(1, "#2f6b2c");
    x.fillStyle = g;
    x.beginPath(); x.moveTo(0, H);
    for (let xx = 0; xx <= W; xx += 16) x.lineTo(xx, H * .9 + Math.sin(xx / W * Math.PI * 6) * H * .02);
    x.lineTo(W, H); x.fill();
  }
  if (p.line === "green") {                               // Green: onda clara na base
    x.globalAlpha = .35; x.strokeStyle = m.cap; x.lineWidth = 6 * s;
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      for (let xx = 0; xx <= W; xx += 16) x.lineTo(xx, H * (.86 + k * .035) + Math.sin(xx / W * Math.PI * 8 + k) * H * .015);
      x.stroke();
    }
  }
  x.restore();
}

/* traseira: logo, nome, composição e avisos */
function backPanel(p, S, m, W, H, BF) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  const pad = W * .1, cw = W - pad * 2;
  const s = H / 900;
  let y = H * .1;
  if (S.pattern === "zebra" || S.pattern === "stripes") {  // placa lisa para o texto ficar legível
    const gb = x.createLinearGradient(0, 0, W, 0);
    gb.addColorStop(0, "rgba(0,0,0,0)"); gb.addColorStop(.06, m.body); gb.addColorStop(.94, m.body); gb.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = gb; x.fillRect(0, 0, W, S.pattern === "zebra" ? H * .935 : H);
  }
  x.fillStyle = S.accent;
  x.font = `italic 900 ${58 * s}px Archivo, sans-serif`;
  x.fillText("BODY", pad, y); y += 50 * s;
  x.fillText("FACTOR®", pad, y); y += 38 * s;
  x.fillStyle = S.ink; x.globalAlpha = .75;
  x.font = `700 ${18 * s}px Archivo, sans-serif`;
  x.fillText(BF.LINES[p.line].name.toUpperCase(), pad, y); y += 50 * s;
  x.globalAlpha = 1;
  x.font = `900 ${40 * s}px Archivo, sans-serif`;
  y = wrap(x, p.name.toUpperCase(), pad, y, cw, 42 * s) + 6 * s;
  x.font = `400 ${19 * s}px Archivo, sans-serif`; x.globalAlpha = .85;
  y = wrap(x, p.sub, pad, y, cw, 24 * s) + 24 * s; x.globalAlpha = 1;
  x.fillStyle = S.accent;
  x.font = `800 ${16 * s}px Archivo, sans-serif`;
  x.fillText("COMPOSIÇÃO", pad, y); y += 12 * s;
  x.strokeStyle = S.accent; x.lineWidth = 2 * s;
  x.beginPath(); x.moveTo(pad, y); x.lineTo(pad + cw, y); x.stroke(); y += 28 * s;
  x.fillStyle = S.ink;
  for (const [k, v] of p.comp) {
    x.font = `400 ${18 * s}px Archivo, sans-serif`;
    const label = x.measureText(k).width > cw * .78 ? k.replace(/ não desnaturado/, "") : k;
    x.fillText(label, pad, y);
    if (v !== "✓") { x.font = `800 ${18 * s}px Archivo, sans-serif`; x.fillText(v, pad + cw - x.measureText(v).width, y); }
    y += 9 * s; x.globalAlpha = .2; x.fillRect(pad, y, cw, 1.5 * s); x.globalAlpha = 1; y += 24 * s;
  }
  y += 12 * s;
  x.font = `700 ${16 * s}px Archivo, sans-serif`;
  y = wrap(x, `SUPLEMENTO ALIMENTAR · ${p.qty.toUpperCase()}`, pad, y, cw, 21 * s) + 10 * s;
  x.font = `400 ${14 * s}px Archivo, sans-serif`; x.globalAlpha = .8;
  y = wrap(x, "Modo de uso: conforme a porção indicada no rótulo.", pad, y, cw, 19 * s) + 8 * s;
  y = wrap(x, "Este produto não é um medicamento. Não exceder a recomendação diária de consumo indicada na embalagem. Mantenha fora do alcance de crianças.", pad, y, cw, 19 * s) + 16 * s;
  x.globalAlpha = 1;
  const bh = 54 * s;
  if (y + bh < H * .88) {
    x.strokeStyle = S.ink; x.globalAlpha = .5; x.lineWidth = 1.5 * s;
    x.strokeRect(pad, y, cw, bh);
    x.font = `700 ${13 * s}px Archivo, sans-serif`;
    x.fillText("LOTE / FAB. / VAL.: VER FUNDO DO POTE", pad + 12 * s, y + bh / 2 + 5 * s);
    x.globalAlpha = 1;
  }
  return c;
}

function wrap(x, text, px, y, maxW, lh) {
  const words = text.split(" "); let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (x.measureText(t).width > maxW && line) { x.fillText(line, px, y); line = w; y += lh; }
    else line = t;
  }
  if (line) { x.fillText(line, px, y); y += lh; }
  return y;
}

export function radialTexture(inner = "rgba(0,0,0,.85)", mid = "rgba(0,0,0,.35)") {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner); g.addColorStop(.45, mid); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
