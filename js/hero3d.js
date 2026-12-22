/* =========================================================
   Body Factor · abertura: o letreiro gira e vira o infinito
   ---------------------------------------------------------
   As letras "BODY FACTOR" em ouro giram, se curvam e se fundem na
   fita do ∞ (BODY fecha a alça esquerda, FACTOR a direita). Depois o
   infinito gira e volta a ser o letreiro, em loop.
   Como funciona: letras e fita seguem a mesma linha central. O ângulo
   dessa linha vai de 0 (reta) ao da lemniscata; a cada quadro ela é
   recalculada e enviada à placa de vídeo, que curva os objetos.
   Arrastar gira; o mouse inclina a cena de leve.
   ========================================================= */
import * as THREE from "three";
import { buildLetreiro, buildFita } from "./letreiro3d.js";

const host = document.getElementById("hero-stage");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mobile = innerWidth < 760;

/* tempos do loop, em segundos */
const T_TEXTO = 2.4, T_VIRA = 2.9, T_INFINITO = 2.6;
const CICLO = T_TEXTO + T_VIRA + T_INFINITO + T_VIRA;

let renderer;
// com "reduzir movimento" ligado ou sem WebGL, fica o logo parado
try { if (host && !reduced && document.documentElement.classList.contains("has-3d")) renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
catch (e) { console.warn("WebGL indisponível: a abertura fica com o logo.", e); }

if (renderer) {
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  const key = new THREE.DirectionalLight(0xfff1d6, 1.2); key.position.set(-3, 4, 5);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(12, 1, .1, 60);
  const world = new THREE.Group();
  scene.add(world);

  /* ---------- linha central: reta → lemniscata ---------- */
  const { geo: textGeo, widthBody, widthFactor } = buildLetreiro();
  const A = 1.72, DEPTH = .27, NS = 512;
  const phi1 = new Float32Array(NS + 1);        // ângulo da lemniscata por comprimento de arco
  let LEN = 0;
  {
    const K = 8192, at = i => { const t = Math.PI / 2 + i / K * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), d = 1 + s * s; return [A * c / d, A * s * c / d]; };
    const S = new Float32Array(K + 1), F = new Float32Array(K + 1);
    let prev = at(0), ang = null;
    for (let i = 1; i <= K; i++) {
      const p = at(i), dx = p[0] - prev[0], dy = p[1] - prev[1];
      S[i] = S[i - 1] + Math.hypot(dx, dy);
      let f = Math.atan2(dy, dx);
      if (ang === null) f += Math.PI * 2;       // começa em 225°
      else while (f - ang > Math.PI) f -= Math.PI * 2;
      if (ang !== null) while (f - ang < -Math.PI) f += Math.PI * 2;
      F[i] = ang = f; prev = p;
    }
    F[0] = F[1]; LEN = S[K];
    for (let j = 0, i = 0; j <= NS; j++) { const s = j / NS * LEN; while (i < K && S[i] < s) i++; phi1[j] = F[i]; }
  }
  const data = new Float32Array((NS + 1) * 4);
  const tex = new THREE.DataTexture(data, NS + 1, 1, THREE.RGBAFormat, THREE.FloatType);
  let alto = 1;                                 // metade da altura da curva no quadro atual
  function centerline(m) {
    let x = 0, y = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let j = 0; j <= NS; j++) {
      const u = j / NS, f = phi1[j] * m;
      if (j) {
        const fm = (phi1[j - 1] + phi1[j]) * .5 * m;
        const flat = (u <= .5 ? widthBody : widthFactor) * 2, v = (flat + (LEN - flat) * m) / NS;
        x += Math.cos(fm) * v; y += Math.sin(fm) * v;
      }
      data.set([x, y, Math.cos(u * Math.PI * 2) * DEPTH * m, f], j * 4);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (let j = 0; j <= NS; j++) { data[j * 4] -= cx; data[j * 4 + 1] -= cy; }
    alto = (y1 - y0) / 2 + .22;
    tex.needsUpdate = true;
  }

  /* ---------- ouro ---------- */
  const U = { uPath: { value: tex }, uM: { value: 0 }, uGlint: { value: -1 } };
  const VERT = `
    uniform sampler2D uPath; uniform float uM; varying float vU;
    vec4 pathAt(float u){ float f = clamp(u,0.,1.)*${NS}.0; float i = min(floor(f), ${NS - 1}.0);
      return mix(texelFetch(uPath, ivec2(int(i),0),0), texelFetch(uPath, ivec2(int(i)+1,0),0), f - i); }`;
  function goldMaterial(fita) {
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffd052, metalness: 1, roughness: fita ? .17 : .2, envMapIntensity: 1.35 });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = VERT + "\n" + sh.vertexShader
        .replace("#include <beginnormal_vertex>", `
          vec4 c = pathAt(position.x); vU = position.x;
          float cf = cos(c.w), sf = sin(c.w);
          vec3 T = vec3(cf, sf, 0.), Nn = vec3(-sf, cf, 0.), B = vec3(0., 0., 1.);
          float tw = uM * (.62 * sin(position.x * 12.56637) );   // torção da fita
          float ct = cos(tw), stw = sin(tw);
          vec3 N2 = Nn * ct + B * stw, B2 = B * ct - Nn * stw;
          ${fita
            ? `float g = smoothstep(.3, .97, uM);
               float tip = mix(smoothstep(0., .07, min(position.x, 1. - position.x)), 1., smoothstep(.8, 1., uM));
               vec2 q = position.yz * g * tip; vec3 n0 = normal;`
            : `float hs = mix(1., .42, smoothstep(.35, 1., uM));
               float ponta = mix(1., smoothstep(0., .09, min(position.x, 1. - position.x)), smoothstep(.6, .85, uM));
               vec2 q = position.yz * vec2(hs, mix(1., .7, uM)) * ponta;
               vec3 n0 = normal;
               // leve abaulado na face: cria o degradê do ouro polido
               n0 = normalize(n0 + vec3(sin(position.x * 40.) * .07, position.y * 1.1 + .05, 0.) * step(.5, abs(normal.z)));`}
          vec3 objectNormal = normalize(T * n0.x + N2 * n0.y + B2 * n0.z);
          #ifdef USE_TANGENT
            vec3 objectTangent = vec3(tangent.xyz);
          #endif`)
        .replace("#include <begin_vertex>", "vec3 transformed = c.xyz + N2 * q.x + B2 * q.y;");
      sh.fragmentShader = "uniform float uGlint; varying float vU;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .74, .3) * exp(-pow((vU - uGlint) * 26., 2.)) * .5;`);
    };
    mat.customProgramCacheKey = () => fita ? "fita" : "letras";
    return mat;
  }
  const text = new THREE.Mesh(textGeo, goldMaterial(false));
  const band = new THREE.Mesh(buildFita(), goldMaterial(true));
  text.frustumCulled = band.frustumCulled = false;
  world.add(text, band);

  /* ---------- faíscas ---------- */
  const N = mobile ? 90 : 220, uTime = { value: 0 }, uBurst = { value: 0 };
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), .6);
    pos.set([Math.cos(a) * r * 2.5, Math.sin(a) * r * .95, (Math.random() - .5) * 1.4], k * 3);
    seed[k] = Math.random() * 10;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  scene.add(new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: { uTime, uBurst, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float seed; uniform float uTime, uPx, uBurst; varying float vA;
      void main(){ vec3 p = position * (1. + uBurst * .12); p.y += sin(uTime*.6 + seed)*.06;
        float a = uBurst * .9; p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
        vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv;
        vA = (.25 + .6*pow(.5+.5*sin(uTime*1.7 + seed*3.),3.)) * (.75 + uBurst);
        gl_PointSize = (4. + 5.*fract(seed)) * uPx * (9. / -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5);
      float a = smoothstep(.5,.0,d); gl_FragColor = vec4(1.,.82,.45, a*a*vA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  })));

  /* ---------- enquadramento ---------- */
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    camera.position.set(0, 0, Math.max(1.9 / 2 / tan, 4.3 / 2 / (tan * camera.aspect)));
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
    const now = performance.now(), d = (e.clientX - st.lastX) * (Math.PI * 2) / (canvas.clientWidth * .9);
    st.rot += d; st.vel = st.vel * .6 + d / Math.max(.001, (now - st.lastT) / 1000) * .4;
    st.lastX = e.clientX; st.lastT = now; st.touched = now;
  });
  const up = () => { if (!st.drag) return; st.drag = false; st.touched = performance.now(); if (performance.now() - st.lastT > 90) st.vel = 0; canvas.classList.remove("is-drag"); };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("lostpointercapture", up);
  if (matchMedia("(hover: hover)").matches)
    addEventListener("pointermove", e => { st.tx = e.clientX / innerWidth - .5; st.ty = e.clientY / innerHeight - .5; }, { passive: true });

  /* ---------- loop ---------- */
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const inOut = v => v * v * v * (v * (v * 6 - 15) + 10);
  let visible = true, last = performance.now(), t = 0, morph = 0, ready = false;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: "60px" }).observe(host);

  function pose(time) {
    const c = time % CICLO;
    const ida = clamp01((c - T_TEXTO) / T_VIRA), volta = clamp01((c - T_TEXTO - T_VIRA - T_INFINITO) / T_VIRA);
    // o giro começa antes e termina depois da transformação
    const mIda = inOut(clamp01((ida - .12) / .76)), mVolta = inOut(clamp01((volta - .12) / .76));
    morph = mIda - mVolta;
    const spin = (inOut(ida) + inOut(volta)) * Math.PI * 2;
    centerline(morph);
    U.uM.value = morph;
    text.visible = morph < .985; band.visible = morph > .3;
    uBurst.value = Math.sin(Math.PI * ida) + Math.sin(Math.PI * volta);
    // brilho que percorre a peça enquanto ela está parada
    const g = c < T_TEXTO ? c / T_TEXTO : (c - T_TEXTO - T_VIRA) / T_INFINITO;
    U.uGlint.value = g >= 0 && g <= 1 ? -.2 + g * 1.4 : -1;
    return spin;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    t += dt; uTime.value = t;
    const spin = pose(window.__bfHero.freeze ?? t);
    if (!st.drag) { st.rot += st.vel * dt; st.vel *= Math.exp(-dt * 2.2); }
    if (!st.drag && now - st.touched > 1600) {      // volta para a posição de frente pelo caminho mais curto
      const home = Math.round(st.rot / (Math.PI * 2)) * Math.PI * 2;
      st.rot += (home - st.rot) * (1 - Math.exp(-dt * 1.6));
    }
    st.mx += (st.tx - st.mx) * (1 - Math.exp(-dt * 3));
    st.my += (st.ty - st.my) * (1 - Math.exp(-dt * 3));
    world.rotation.y = spin + st.rot + Math.sin(t * .7) * (.16 + .14 * morph) + st.mx * .3;
    world.rotation.x = .06 + Math.sin(t * .5) * .07 + st.my * .2;
    world.position.y = Math.sin(t * .9) * .025;
    const grow = 1 - Math.pow(1 - clamp01(t / 1.1), 3);
    // no meio da transformação a curva fica mais alta: recua para não cortar
    const lado = Math.abs(Math.sin(world.rotation.y)), perto = 1 + lado * .3;
    world.scale.setScalar((.8 + .2 * grow) * Math.min(1, .93 / ((alto + lado * 2.1 * Math.abs(Math.sin(world.rotation.x))) * perto)));
    renderer.render(scene, camera);
    if (!ready) { ready = true; host.classList.add("is-3d"); }
  }

  window.__bfHero = { get rotation() { return world.rotation.y; }, get morph() { return morph; }, ciclo: CICLO };
  requestAnimationFrame(tick);
}

/* estúdio escuro com painéis de luz: reflexos contrastados, como no logo */
function studio(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x2c2009);
  const panel = (x, y, z, w, h, color, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(0, 7, 3, 12, 4, 0xfff6dc, 6);         // teto
  panel(-7, 2, 5, 2.2, 8, 0xfff0c4, 6);       // laterais
  panel(7, 1, 4, 2.6, 8, 0xffeab0, 5);
  panel(0, 1.6, 9, 9, 1.8, 0xfff3d2, 2.4);    // frente
  panel(0, -6, 5, 12, 3, 0xffd06a, 2.2);        // chão quente
  panel(3, -1.5, 9, 3, 1.4, 0xffd77a, 1.5);
  panel(-5, 0, -7, 4, 6, 0xffe6a8, 3);        // contraluz
  panel(5, 3, -7, 3, 5, 0xffe6a8, 3);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .015).texture;
  p.dispose();
  return t;
}
