/* =========================================================
   Body Factor — site informativo (sem venda)
   >>> PREENCHA AQUI os dados do cliente. O que ficar vazio não aparece no site. <<<
   ========================================================= */
const CONFIG = {
  instagram: "",               // ex.: https://instagram.com/bodyfactor
  whatsapp: "",                // só números com DDI, ex.: 5511999999999
  email: "",                   // ex.: contato@bodyfactor.com.br
  razao: "", cnpj: "", endereco: ""
};

/* As 5 linhas (ordem enviada pelo cliente). "desc" fala só da identidade visual. */
const LINES = {
  green:    { name: "Green",           color: "#9bd35a", desc: "Potes translúcidos, com uma cor para cada fórmula." },
  supps:    { name: "Supps",           color: "#f5d531", desc: "Preto com textura marcante e tampa amarela." },
  native:   { name: "Native",          color: "#78b86a", desc: "Branco com verde, visual leve e natural." },
  le:       { name: "Limited Edition", color: "#d9dde3", desc: "Preto com faixas prateadas, edição limitada." },
  clinical: { name: "Clinical Séries", color: "#e2b65c", desc: "Branco com dourado, visual clínico e sofisticado." }
};
const LINE_IDS = Object.keys(LINES);

/* As 8 fórmulas: as mesmas nas 5 linhas. Textos e doses copiados da frente dos rótulos.
   "tags" = frases que aparecem no próprio rótulo. Confirmar a tabela completa com o cliente. */
const FORMULAS = [
  { id: "coenzima-q10", name: "Coenzima Q10", sub: "100 mg",
    comp: [["Coenzima Q10", "100 mg"]], tags: [],
    about: "A coenzima Q10 é uma substância presente naturalmente nas células do organismo." },
  { id: "nac", name: "NAC", sub: "N-acetil L-cisteína",
    comp: [["L-cisteína", "600 mg"]], tags: [],
    about: "A N-acetilcisteína (NAC) é uma forma acetilada do aminoácido L-cisteína." },
  { id: "magnesio-bisglicinato", name: "Magnésio Bisglicinato", sub: "Magnésio 309 mg",
    comp: [["Magnésio", "309 mg"]], tags: ["O magnésio auxilia no funcionamento muscular"],
    about: "Magnésio, um mineral essencial, na forma de bisglicinato: ligado ao aminoácido glicina." },
  { id: "6-magnesios", name: "6 Magnésios", sub: "6 fontes de magnésio",
    comp: [["Citrato malato", "✓"], ["Ascorbato", "✓"], ["Óxido", "✓"], ["Bisglicinato", "✓"], ["Taurato", "✓"], ["Hidróxido", "✓"]], tags: [],
    about: "Reúne seis fontes de magnésio, um mineral essencial, em uma única fórmula." },
  { id: "5-magnesios-treonina", name: "5 Magnésios + Treonina", sub: "5 fontes de magnésio + treonina",
    comp: [["Bisglicinato", "✓"], ["Cloreto", "✓"], ["Malato", "✓"], ["Taurato", "✓"], ["Óxido", "✓"], ["Treonina", "✓"]], tags: [],
    about: "Combina cinco fontes de magnésio com treonina em uma única fórmula." },
  { id: "vitaminas-d3-k2", name: "Vitaminas D3 + K2", sub: "D3 2.000 UI · K2 149 µg",
    comp: [["Vitamina D3", "2.000 UI"], ["Vitamina K2", "149 µg"]], tags: [],
    about: "Combina a vitamina D3 com a vitamina K2 em uma única fórmula." },
  { id: "cabelo-pele-unha", name: "Cabelo, Pele e Unha", sub: "6 vitaminas e minerais",
    comp: [["Biotina", "✓"], ["Zinco", "✓"], ["Silício", "✓"], ["Selênio", "✓"], ["Cromo", "✓"], ["Vitamina B6", "✓"]], tags: [],
    about: "Combinação de biotina, zinco, silício, selênio, cromo e vitamina B6." },
  { id: "colageno-tipo-ii", name: "Colágeno Tipo II", sub: "Colágeno tipo II não desnaturado",
    comp: [["Colágeno tipo II não desnaturado", "✓"]],
    tags: ["O colágeno tipo II não desnaturado auxilia na manutenção da função articular"],
    about: "Forma de colágeno que mantém a sua estrutura original (não desnaturada)." }
];

/* 40 produtos = 5 linhas × 8 fórmulas */
const PRODUCTS = LINE_IDS.flatMap(line => FORMULAS.map(f => ({
  ...f, formula: f.id, line, slug: `${line}-${f.id}`, qty: "60 cápsulas"
})));

/* ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const pad = n => String(n).padStart(2, "0");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasGL = !!document.createElement("canvas").getContext("webgl2");
document.documentElement.classList.toggle("has-3d", hasGL);

/* contatos: só aparecem se estiverem preenchidos no CONFIG */
function show(el, href) { el.href = href; el.hidden = false; if (/^https?:/.test(href)) { el.target = "_blank"; el.rel = "noopener"; } }
$$("[data-wa]").forEach(a => { if (CONFIG.whatsapp) show(a, `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(a.dataset.wa)}`); });
$$('[data-link="email"]').forEach(a => { if (CONFIG.email) show(a, `mailto:${CONFIG.email}`); });
$$('[data-link="instagram"]').forEach(a => { if (CONFIG.instagram) show(a, CONFIG.instagram); });
if (CONFIG.whatsapp || CONFIG.email) $("#contato").hidden = false;
const legal = [CONFIG.razao, CONFIG.cnpj && `CNPJ ${CONFIG.cnpj}`, CONFIG.endereco].filter(Boolean).join(" · ");
if (legal) { $("#legal").textContent = legal; $("#legal").hidden = false; }
$("#ano").textContent = new Date().getFullYear();

/* ---------- carregamento: infinito desenhado ---------- */
const loader = $(".loader");
const hideLoader = () => loader && loader.classList.add("is-out");
if (reduced) hideLoader();
addEventListener("load", () => setTimeout(hideLoader, 350));
setTimeout(hideLoader, 2600);                       // nunca segura o site

/* ---------- as 5 linhas: painéis que se abrem ---------- */
const lshow = $("#linhas-grid");
const TRIO = ["magnesio-bisglicinato", "coenzima-q10", "vitaminas-d3-k2"];   // potes de cada painel (o do meio fica à frente)
lshow.innerHTML = LINE_IDS.map(id => `
  <a class="lp" style="--c:${LINES[id].color}" data-go="${id}" href="#produtos">
    <span class="lp__jars" aria-hidden="true">${TRIO.map(f => `<img src="assets/produtos/${id}-${f}.webp" alt="" width="480" height="923" loading="lazy">`).join("")}</span>
    <span class="lp__txt">
      <b>${esc(LINES[id].name)}</b>
      <span class="lp__more"><span>${esc(LINES[id].desc)}</span><span class="lp__go">Ver as 8 fórmulas <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></span>
    </span>
  </a>`).join("");
{
  const panels = $$(".lp", lshow);
  let on = 0, paused = false, seen = false;
  const open = k => { on = k; panels.forEach((p, i) => p.classList.toggle("is-on", i === k)); };
  open(0);
  panels.forEach((p, k) => {
    p.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { paused = true; open(k); } });
    p.addEventListener("focus", () => { paused = true; open(k); });
  });
  lshow.addEventListener("pointerleave", () => { paused = lshow.contains(document.activeElement); });
  lshow.addEventListener("focusout", () => { paused = false; });
  new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: .35 }).observe(lshow);
  // passa de linha em linha sozinho até a pessoa escolher uma
  if (!reduced) setInterval(() => { if (seen && !paused && !document.hidden) open((on + 1) % panels.length); }, 3200);
}

/* ---------- vitrine: linha × fórmula ---------- */
const section = $("#produtos");
const tabs = $("#tabs"), fchips = $("#formulas"), info = $("#info"), others = $("#outras");
tabs.innerHTML = LINE_IDS.map(id =>
  `<button role="tab" class="tab" data-tab="${id}" style="--c:${LINES[id].color}"><i></i>${esc(LINES[id].name)}</button>`).join("");
fchips.innerHTML = FORMULAS.map((f, k) =>
  `<button class="fchip" data-f="${k}"><span>${pad(k + 1)}</span>${esc(f.name)}</button>`).join("");

const state = { line: LINE_IDS[0], f: 0 };
const indexOf = (line, f) => LINE_IDS.indexOf(line) * FORMULAS.length + f;

function render(dir = 0) {
  const p = PRODUCTS[indexOf(state.line, state.f)];
  const L = LINES[p.line];
  section.dataset.line = p.line;
  section.style.setProperty("--accent", L.color);
  $$(".tab", tabs).forEach(t => t.setAttribute("aria-selected", t.dataset.tab === p.line));
  $$(".fchip", fchips).forEach(c => c.setAttribute("aria-pressed", +c.dataset.f === state.f));
  const active = $(`.fchip[data-f="${state.f}"]`, fchips);
  if (active && fchips.scrollWidth > fchips.clientWidth) {
    fchips.scrollTo({ left: active.offsetLeft - fchips.clientWidth / 2 + active.offsetWidth / 2, behavior: reduced ? "auto" : "smooth" });
  }
  info.innerHTML = `
    <span class="info__line">${esc(L.name)}</span>
    <h3>${esc(p.name)}</h3>
    <p class="info__sub">${esc(p.sub)}</p>
    <p class="info__about">${esc(p.about)}</p>
    <div class="comp">
      <p class="comp__t">Composição</p>
      <ul>${p.comp.map(([k, v]) => `<li><span>${esc(k)}</span><span>${esc(v)}</span></li>`).join("")}</ul>
    </div>
    <div class="chips">
      <span class="chip chip--qty">${esc(p.qty)}</span>
      ${p.tags.map(t => `<span class="chip">${esc(t)}</span>`).join("")}
    </div>
    <div class="info__ctas"><button class="btn btn--gold" data-ficha>Ver a ficha completa</button></div>`;
  info.classList.remove("is-in"); void info.offsetWidth; info.classList.add("is-in");
  others.innerHTML = LINE_IDS.map(id => `
    <button class="swatch${id === p.line ? " is-on" : ""}" data-line="${id}" style="--c:${LINES[id].color}" aria-label="${esc(p.name)} na linha ${esc(LINES[id].name)}" title="${esc(LINES[id].name)}">
      <img src="assets/produtos/${id}-${p.formula}.webp" alt="" width="480" height="923" loading="lazy">
    </button>`).join("");
  $("#cur").textContent = pad(state.f + 1);
  $("#bar").style.width = `${((state.f + 1) / FORMULAS.length) * 100}%`;
  $("#stage-img").src = `assets/produtos/${p.slug}.webp`;
  $("#stage-img").alt = `Pote Body Factor ${L.name} ${p.name}`;
  document.dispatchEvent(new CustomEvent("bf:produto", { detail: { idx: indexOf(state.line, state.f), dir } }));
}
function setLine(line) { if (line !== state.line) { state.line = line; render(0); } }
function step(d) { state.f = (state.f + d + FORMULAS.length) % FORMULAS.length; render(d); }

tabs.addEventListener("click", e => { const t = e.target.closest(".tab"); if (t) setLine(t.dataset.tab); });
fchips.addEventListener("click", e => { const c = e.target.closest(".fchip"); if (c && +c.dataset.f !== state.f) { const d = +c.dataset.f > state.f ? 1 : -1; state.f = +c.dataset.f; render(d); } });
others.addEventListener("click", e => { const s = e.target.closest(".swatch"); if (s) setLine(s.dataset.line); });
$(".arrow--prev").addEventListener("click", () => step(-1));
$(".arrow--next").addEventListener("click", () => step(1));
$(".stage").addEventListener("keydown", e => {
  if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
});

/* o pote 3D (js/vitrine3d.js) e o infinito (js/hero3d.js) leem daqui */
window.BF = { PRODUCTS, LINES, LINE_IDS, FORMULAS, get idx() { return indexOf(state.line, state.f); }, get state() { return { ...state }; } };
render(0);

/* cartões, rodapé e herói abrem a linha escolhida na vitrine */
$$("[data-go]").forEach(a => a.addEventListener("click", () => setLine(a.dataset.go)));

/* ---------- ficha ---------- */
const dlg = $("#ficha");
const WARN = "Este produto não é um medicamento. Não exceder a recomendação diária de consumo indicada na embalagem. Mantenha fora do alcance de crianças. Gestantes, nutrizes e crianças até 3 anos somente com orientação de médico ou nutricionista.";
info.addEventListener("click", e => {
  if (!e.target.closest("[data-ficha]")) return;
  const p = PRODUCTS[indexOf(state.line, state.f)];
  dlg.style.setProperty("--accent", LINES[p.line].color);
  $("#ficha-body").innerHTML = `
    <div class="ficha__img"><img src="assets/produtos/${p.slug}.webp" alt="Pote ${esc(LINES[p.line].name)} ${esc(p.name)}"></div>
    <div class="ficha__txt">
      <span class="info__line">${esc(LINES[p.line].name)}</span>
      <h3 id="ficha-nome">${esc(p.name)}</h3>
      <p>${esc(p.sub)} · ${esc(p.qty)}</p>
      <h4>O que é</h4>
      <p>${esc(p.about)}</p>
      <h4>Composição</h4>
      <ul>${p.comp.map(([k, v]) => `<li>${esc(k)}${v !== "✓" ? ": <b>" + esc(v) + "</b>" : ""}</li>`).join("")}</ul>
      ${p.tags.length ? `<h4>No rótulo</h4><ul>${p.tags.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      <h4>Modo de uso</h4>
      <p>Conforme a porção indicada no rótulo.</p>
      <p class="ficha__warn">${WARN}</p>
    </div>`;
  dlg.showModal();
});
dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });

/* ---------- header ---------- */
const header = $(".header");
const onScroll = () => header.classList.toggle("is-solid", scrollY > 20);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------- revelar ao rolar ---------- */
const io = new IntersectionObserver(es => es.forEach(en => {
  if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
}), { threshold: 0.12 });
$$(".reveal").forEach(el => io.observe(el));

/* ---------- Quem somos: o infinito se desenha com a rolagem ---------- */
const hist = $(".qs__txt");
const path = $("#inf-path"), dot = $("#inf-dot"), caps = $$(".cap");
if (hist && path) {
  const len = path.getTotalLength();
  path.style.strokeDasharray = len;
  let prog = reduced ? 1 : 0, loop = 0, lastT = performance.now();
  const measure = () => {
    const r = hist.getBoundingClientRect();
    const p = (innerHeight * .6 - r.top) / r.height;
    prog = reduced ? 1 : Math.min(1, Math.max(0, p));
    caps.forEach(el => el.classList.toggle("is-lit", reduced || el.getBoundingClientRect().top < innerHeight * .72));
  };
  addEventListener("scroll", measure, { passive: true });
  addEventListener("resize", measure);
  measure();
  // traço desenhado pela rolagem + ponto de luz que corre o infinito em loop
  const tick = now => {
    requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
    path.style.strokeDashoffset = len * (1 - prog);
    if (!reduced) loop = (loop + dt * .11) % 1;
    const pt = path.getPointAtLength(len * (reduced ? .25 : loop));
    dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
    dot.style.opacity = Math.min(1, prog * 3);
  };
  requestAnimationFrame(tick);
}
