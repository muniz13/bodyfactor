/* =========================================================
   Body Factor · letras do logo em 3D
   ---------------------------------------------------------
   Desenho das letras (caixa de 100 de altura, [x, y, raio do canto])
   e montagem do letreiro: extrusão, inclinação e subdivisão, para
   que ele possa ser curvado sem quinas.
   ========================================================= */
import * as THREE from "three";

const box = (x0, y0, x1, y1, r) => [[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]];
const O = { w: 76, o: box(0, 0, 76, 100, 27), h: [box(29, 21, 47, 79, 9)] };
const GLYPH = {
  B: { w: 78, o: [[0, 0, 0], [75, 0, 24], [75, 48, 15], [68, 52, 3], [78, 58, 10], [78, 100, 23], [0, 100, 0]], h: [box(29, 20, 47, 40, 5), box(29, 61, 48, 80, 5)] },
  O,
  D: { w: 76, o: [[0, 0, 0], [76, 0, 29], [76, 100, 29], [0, 100, 0]], h: [[[29, 21, 0], [47, 21, 10], [47, 79, 10], [29, 79, 0]]] },
  Y: { w: 90, o: [[29, 0, 0], [61, 0, 0], [61, 38, 0], [90, 100, 0], [59, 100, 0], [45, 64, 0], [31, 100, 0], [0, 100, 0], [29, 38, 0]], h: [] },
  F: { w: 70, o: [[0, 0, 0], [30, 0, 0], [30, 36, 0], [63, 36, 0], [63, 57, 0], [30, 57, 0], [30, 79, 0], [71, 79, 0], [71, 100, 0], [0, 100, 0]], h: [] },
  A: { w: 100, o: [[0, 0, 0], [30, 0, 0], [35, 17, 0], [65, 17, 0], [70, 0, 0], [100, 0, 0], [71, 100, 0], [29, 100, 0]], h: [[[41, 37, 0], [59, 37, 0], [51.5, 74, 0], [48.5, 74, 0]]] },
  C: { w: 76, o: [[0, 0, 27], [76, 0, 27], [76, 36, 0], [47, 36, 0], [47, 21, 8], [29, 21, 8], [29, 79, 8], [47, 79, 8], [47, 65, 0], [76, 65, 0], [76, 100, 27], [0, 100, 27]], h: [] },
  T: { w: 84, o: [[26, 0, 0], [58, 0, 0], [58, 79, 0], [84, 79, 0], [84, 100, 0], [0, 100, 0], [0, 79, 0], [26, 79, 0]], h: [] },
  R: { w: 78, o: [[0, 0, 0], [29, 0, 0], [29, 37, 0], [41, 37, 0], [50, 0, 0], [81, 0, 0], [69, 42, 4], [78, 52, 10], [78, 100, 24], [0, 100, 0]], h: [box(29, 57, 48, 80, 5)] }
};
/* espaço antes de cada letra (ajuste ótico) */
const WORDS = [["B", 0, "O", 9, "D", 9, "Y", 4], ["F", 0, "A", -9, "C", 3, "T", 4, "O", 0, "R", 9]];
const SHEAR = .37;

/* contorno com cantos arredondados */
function trace(path, pts, ox) {
  const n = pts.length;
  pts.forEach(([x, y, r], i) => {
    const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n];
    const da = Math.hypot(ax - x, ay - y), db = Math.hypot(bx - x, by - y);
    const q = Math.min(r, da * .5, db * .5);
    const S = (px, py) => [px + ox + (py - 50) * SHEAR, py - 50];
    const a = S(x + (ax - x) / da * q, y + (ay - y) / da * q), b = S(x + (bx - x) / db * q, y + (by - y) / db * q), c = S(x, y);
    if (i === 0) path.moveTo(...a); else path.lineTo(...a);
    if (q > 0) { // arco ~circular
      const k = .5523;
      path.bezierCurveTo(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k, ...b);
    }
  });
  path.closePath();
}

/* divide as arestas longas (em x) mantendo a malha fechada */
function subdivide(pos, nor, max) {
  for (let pass = 0; pass < 7; pass++) {
    const P = [], N = []; let cut = false;
    for (let i = 0; i < pos.length; i += 9) {
      const p = [0, 1, 2].map(k => pos.slice(i + k * 3, i + k * 3 + 3)), n = [0, 1, 2].map(k => nor.slice(i + k * 3, i + k * 3 + 3));
      const len = k => Math.hypot(p[k][0] - p[(k + 1) % 3][0], p[k][1] - p[(k + 1) % 3][1]);
      const L = [len(0), len(1), len(2)], m = L.indexOf(Math.max(...L));
      if (L[m] <= max) { P.push(...p.flat()); N.push(...n.flat()); continue; }
      cut = true;
      const long = L.map(l => l > max), mid = (A, k) => A[k].map((v, j) => (v + A[(k + 1) % 3][j]) / 2);
      const out = (...ix) => ix.forEach(q => { P.push(...(q < 3 ? p[q] : mid(p, q - 3))); N.push(...(q < 3 ? n[q] : mid(n, q - 3))); });
      const c = long.filter(Boolean).length;
      if (c === 3) { out(0, 3, 5); out(3, 1, 4); out(5, 4, 2); out(3, 4, 5); }
      else if (c === 1) { const a = long.indexOf(true), b = (a + 1) % 3, d = (a + 2) % 3; out(a, a + 3, d); out(a + 3, b, d); }
      else { const s = long.indexOf(false), t = (s + 1) % 3, w = (s + 2) % 3; out(s, t, t + 3); out(s, t + 3, w + 3); out(t + 3, w, w + 3); }
    }
    pos = P; nor = N;
    if (!cut) break;
  }
  return [pos, nor];
}

/* devolve a geometria com x trocado por u (0–.5 = BODY, .5–1 = FACTOR) */
export function buildLetreiro({ height = .43, depth = .15, curve = 10, step = 7 } = {}) {
  const k = height / 100, gap = 32;
  const widths = [], shapes = [];
  let x = 0;
  WORDS.forEach((w, wi) => {
    if (wi) x += gap;
    const x0 = x;
    for (let i = 0; i < w.length; i += 2) {
      const g = GLYPH[w[i]]; x += w[i + 1];
      const s = new THREE.Shape(); trace(s, g.o, x);
      g.h.forEach(h => { const p = new THREE.Path(); trace(p, h, x); s.holes.push(p); });
      shapes.push(s); x += g.w;
    }
    widths.push([x0, x]);
  });
  const mid = widths[0][1] + gap / 2, end = widths[1][1];
  const geo = new THREE.ExtrudeGeometry(shapes, { depth: depth / k - 5, curveSegments: curve, bevelEnabled: true, bevelThickness: 2.5, bevelSize: 1.7, bevelOffset: -1.7, bevelSegments: 2 });
  geo.translate(0, 0, -(depth / k - 5) / 2);
  const flat = geo.index ? geo.toNonIndexed() : geo;
  const [P, N] = subdivide(Array.from(flat.attributes.position.array), Array.from(flat.attributes.normal.array), step);
  const pad = 14, WB = mid + pad, WF = end + pad - mid;       // folga nas pontas: as letras não chegam ao cruzamento
  for (let i = 0; i < P.length; i += 3) {
    const px = P[i];
    P[i] = px < mid ? (px + pad) / WB * .5 : .5 + (px - mid) / WF * .5;
    P[i + 1] *= k; P[i + 2] *= k;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  return { geo: out, widthBody: WB * k, widthFactor: WF * k };
}

/* fita do infinito: seção retangular chanfrada, x = u */
export function buildFita({ w = .17, h = .1, c = .022, seg = 420 } = {}) {
  const sec = [[w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c], [-w + c, -h], [w - c, -h]];
  const P = [], N = [], I = [];
  sec.forEach((a, k) => {
    const b = sec[(k + 1) % sec.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    const base = P.length / 3;
    for (let i = 0; i <= seg; i++) for (const q of [a, b]) { P.push(i / seg, q[0], q[1]); N.push(0, n[0], n[1]); }
    for (let i = 0; i < seg; i++) { const o = base + i * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}
