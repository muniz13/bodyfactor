/* =========================================================
   Body Factor · herói: infinito dourado em 3D
   ---------------------------------------------------------
   Um tubo de ouro em forma de lemniscata (∞) que se desenha na
   entrada e fica em movimento contínuo (balanço, inclinação e
   brilhos correndo pela curva). Arrastar gira o infinito; o mouse
   inclina a cena de leve.
   ========================================================= */
import * as THREE from "three";
import { RoomEnvironment } from "../assets/vendor/RoomEnvironment.js";

const BF = window.BF;
const host = document.getElementById("hero-stage");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mobile = innerWidth < 760;

let renderer;
try { if (document.documentElement.classList.contains("has-3d")) renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
catch (e) { console.warn("WebGL indisponível: o herói fica com o logo.", e); }

/* lemniscata de Bernoulli com profundidade: as duas passagens pelo centro ficam separadas */
class Infinity3D extends THREE.Curve {
  constructor(a = 1.5, depth = .3) { super(); this.a = a; this.depth = depth; }
  getPoint(t, out = new THREE.Vector3()) {
    const u = t * Math.PI * 2, s = Math.sin(u), c = Math.cos(u), d = 1 + s * s;
    return out.set(this.a * c / d, this.a * s * c / d * 1.1, this.depth * s);
  }
}

if (renderer && host && BF) {
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .9;
  const key = new THREE.DirectionalLight(0xfff1d6, 2.2); key.position.set(-3, 4, 5);
  const rim = new THREE.DirectionalLight(0xffc86a, 1.6); rim.position.set(4, -1, -3);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, .2));

  const camera = new THREE.PerspectiveCamera(30, 1, .1, 50);
  const world = new THREE.Group();          // inclinação (mouse) e giro (arrastar)
  scene.add(world);

  /* ---------- o infinito ---------- */
  const curve = new Infinity3D(1.5, .3);
  const SEG = 480, RAD = 16;
  const tubeGeo = new THREE.TubeGeometry(curve, SEG, .13, RAD, true);
  const uTime = { value: 0 };
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xe7b24a, metalness: 1, roughness: .2, clearcoat: .6, clearcoatRoughness: .15,
    emissive: 0x000000, envMapIntensity: 1.25
  });
  gold.defines = { USE_UV: "" };
  gold.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.fragmentShader = "uniform float uTime;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `
      #include <emissivemap_fragment>
      {
        // dois pulsos de luz que correm pela curva
        float d = fract(vUv.x * 2.0 - uTime * 0.22);
        float s = exp(-pow((d - 0.5) * 13.0, 2.0));
        totalEmissiveRadiance += vec3(1.0, 0.8, 0.42) * s * 1.9;
      }`);
  };
  const tube = new THREE.Mesh(tubeGeo, gold);
  world.add(tube);
  const totalIdx = tubeGeo.index.count;

  /* ---------- faíscas douradas ---------- */
  const N = mobile ? 140 : 260;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  const tmp = new THREE.Vector3();
  for (let k = 0; k < N; k++) {
    curve.getPoint(Math.random(), tmp);
    pos.set([tmp.x + (Math.random() - .5) * .9, tmp.y + (Math.random() - .5) * .9, tmp.z + (Math.random() - .5) * .9], k * 3);
    seed[k] = Math.random() * 10;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const sparks = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: { uTime, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float seed; uniform float uTime; uniform float uPx; varying float vA;
      void main(){ vec3 p = position; p.y += sin(uTime*.6 + seed)*.05;
        vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv;
        vA = .35 + .65*pow(.5+.5*sin(uTime*1.7 + seed*3.),3.);
        gl_PointSize = (5. + 5.*fract(seed)) * uPx * (3.2 / -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5);
      float a = smoothstep(.5,.0,d); gl_FragColor = vec4(1.,.82,.45, a*a*vA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  world.add(sparks);

  /* ---------- tamanho e enquadramento ---------- */
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const needW = mobile ? 4 : 3.55, needH = 1.9;                    // só o infinito, bem grande
    const dist = Math.max((needH / 2) / Math.tan(fov / 2), (needW / 2) / (Math.tan(fov / 2) * camera.aspect));
    camera.position.set(0, .15, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(host);
  size();

  /* ---------- interação ---------- */
  const st = { rot: 0, vel: 0, drag: false, lastX: 0, lastT: 0, touched: -1e9, mx: 0, my: 0, tx: 0, ty: 0 };
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    st.drag = true; st.vel = 0; st.lastX = e.clientX; st.lastT = performance.now();
    canvas.setPointerCapture(e.pointerId); canvas.classList.add("is-drag");
  });
  canvas.addEventListener("pointermove", e => {
    if (!st.drag) return;
    const now = performance.now(), d = (e.clientX - st.lastX) * (Math.PI * 2) / (canvas.clientWidth * 1.4);
    st.rot += d; st.vel = st.vel * .6 + d / Math.max(.001, (now - st.lastT) / 1000) * .4;
    st.lastX = e.clientX; st.lastT = now; st.touched = now;
  });
  const up = () => { if (!st.drag) return; st.drag = false; st.touched = performance.now(); if (performance.now() - st.lastT > 90) st.vel = 0; canvas.classList.remove("is-drag"); };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("lostpointercapture", up);
  addEventListener("pointermove", e => { st.tx = e.clientX / innerWidth - .5; st.ty = e.clientY / innerHeight - .5; }, { passive: true });

  /* ---------- loop ---------- */
  let visible = true, last = performance.now(), born = -1, scrollK = 0;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: "60px" }).observe(host);
  addEventListener("scroll", () => { scrollK = Math.min(1, scrollY / innerHeight); }, { passive: true });
  const ease = t => 1 - Math.pow(1 - t, 3);

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    if (born < 0) { born = now; host.classList.add("is-3d"); }
    const age = (now - born) / 1000;
    const t = reduced ? 0 : age;
    uTime.value = reduced ? 1.2 : age;

    // entrada: o infinito se desenha ao longo da curva
    const draw = reduced ? 1 : ease(Math.min(1, age / 1.8));
    tubeGeo.setDrawRange(0, Math.ceil(totalIdx * draw / 6) * 6);

    // giro: arrasto com inércia; parado, balança devagar
    if (!st.drag) { st.rot += st.vel * dt; st.vel *= Math.exp(-dt * 2.2); }
    const idle = now - st.touched > 2200;
    if (idle) st.rot += (0 - st.rot) * (1 - Math.exp(-dt * .8));
    st.mx += (st.tx - st.mx) * (1 - Math.exp(-dt * 3));
    st.my += (st.ty - st.my) * (1 - Math.exp(-dt * 3));
    world.rotation.y = st.rot + (reduced ? 0 : Math.sin(t * .42) * .55) + st.mx * .35;
    world.rotation.x = -.1 + (reduced ? 0 : Math.sin(t * .31) * .16) + st.my * .2 + scrollK * .5;
    world.rotation.z = reduced ? 0 : Math.sin(t * .27 + 1) * .06;
    world.position.y = reduced ? 0 : Math.sin(t * .8) * .05;

    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);

  window.__bfHero = { get rotation() { return world.rotation.y; } };
}
