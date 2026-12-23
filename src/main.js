import { catalog } from "./catalog.js";
import { siteConfig, movementForDial, movementForModel, formatPrice } from "./config.js";
import { t, price as fmtMoney, getLang, setLang, translateDom } from "./i18n.js";
import { mountedHandsSvg } from "./hands-svg.js";

const LAST = 7;
const GENERIC_BRACELETS = [
  { id: "jubilee", name: "Brazalete Jubilee", note: "Acero, eslabones Jubilee" },
  { id: "caucho", name: "Correa de caucho", note: "Caucho deportivo" },
  { id: "cuero", name: "Correa de cuero", note: "Piel" },
];
const BRACELETS = catalog.bracelets && catalog.bracelets.length ? catalog.bracelets : GENERIC_BRACELETS;
const braceletKind = (b) => (b ? b.category || b.id : "jubilee");
const state = {
  step: 1,
  setCategory: "jubilee",
  dialCategory: catalog.dialCategories[0].id,
  bezelCategory: catalog.bezelCategories[0].id,
  bezelId: "BISEL-03", // ejemplo montado al abrir (como los configuradores de referencia)
  handCategory: catalog.handCategories[0].id,
  mode: "set", // "set" = conjunto caja+brazalete · "separate" = caja sola + brazalete
  setId: "CAJA-J1-01",
  caseId: null,
  braceletId: null,
  braceletCategory: "jubilee",
  dialId: "DIAL-NAUT-02",
  handId: "AGUJAS-MERC-05",
  modelId: null,
  orderKind: "custom",
  lightboxIndex: 0,
};

const $ = (sel) => document.querySelector(sel);
const els = {
  steps: $("#steps"), tabs: $("#category-tabs"), grid: $("#option-grid"), stepNote: $("#step-note"),
  summaryStep: $("#summary-step"), prev: $("#prev-step"), next: $("#next-step"),
  summaryLines: $("#summary-lines"), summaryPrice: $("#summary-price"), summaryCalibre: $("#summary-calibre"),
  summaryOrder: $("#summary-order"), summaryReset: $("#summary-reset"), summaryCard: $("#summary-card"),
  modelGrid: $("#model-grid"), form: $("#order-form"), name: $("#field-name"), email: $("#field-email"),
  phone: $("#field-phone"), notes: $("#field-notes"), status: $("#form-status"), preview: $("#order-preview"),
  lightbox: $("#lightbox"), lightboxImage: $("#lightbox-image"), lightboxTitle: $("#lightbox-title"),
  lightboxCode: $("#lightbox-code"), lightboxBlurb: $("#lightbox-blurb"), lightboxPrice: $("#lightbox-price"),
  toast: $("#toast"), mobileToggle: $("#mobile-summary-toggle"), mobileLabel: $("#mobile-summary-label"),
  viewer: $("#watch-viewer"), viewerHint: $("#viewer-hint"), viewerHands: $("#viewer-hands"),
};

let geometry = {};

const byId = (list, id) => list.find((item) => item.id === id) || null;
const selectedSet = () => (state.mode === "set" ? byId(catalog.cases, state.setId) : null);
const selectedCase = () => (state.mode === "separate" ? byId(catalog.cases, state.caseId) : null);
const baseCase = () => selectedSet() || selectedCase();
const selectedBracelet = () => {
  if (state.mode === "set") {
    const s = selectedSet();
    return s ? GENERIC_BRACELETS.find((b) => b.id === s.category) || null : null;
  }
  if (state.mode === "separate") return byId(BRACELETS, state.braceletId);
  return null;
};
const selectedDial = () => byId(catalog.dials, state.dialId);
const selectedHands = () => byId(catalog.hands, state.handId);
const selectedBezel = () => byId(catalog.bezels || [], state.bezelId);
const selectedModel = () => byId(catalog.models, state.modelId);
const isModelOrder = () => state.orderKind === "model" && Boolean(selectedModel());
const layerSrc = (item) => item.image.replace("./media/", "./media-layers/").replace(/\.webp$/, ".png");

function currentMovement() {
  if (isModelOrder()) return movementForModel(selectedModel());
  return movementForDial(selectedDial());
}
const priceText = () => {
  const m = currentMovement();
  return m ? fmtMoney(m.price) : t("Desde 200 €");
};
const calibreText = () => {
  const m = currentMovement();
  if (!m) return t("Calibre según esfera · NH35 200 € · NH36 250 € · NH38 Nautilus 250 €");
  return (getLang() === "en" ? "Calibre Seiko " : "Calibre Seiko ") + m.calibre + " (" + t(m.detail) + ")";
};

function baseReady() {
  if (state.mode === "set") return Boolean(state.setId);
  if (state.mode === "separate") return Boolean(state.caseId && state.braceletId);
  return false;
}
const configComplete = () => baseReady() && Boolean(state.dialId && state.handId);
function missingText() {
  const missing = [];
  if (!baseReady()) {
    if (state.mode === "separate" && state.caseId) missing.push("brazalete (paso 4)");
    else if (state.mode === "separate" && state.braceletId) missing.push("caja (paso 2)");
    else missing.push("conjunto caja y brazalete (paso 1) o caja + brazalete (pasos 2 y 4)");
  }
  if (!state.dialId) missing.push("esfera (paso 5)");
  if (!state.handId) missing.push("agujas (paso 6)");
  return missing.map(t).join(", ");
}
function customOrder() {
  state.orderKind = "custom";
  state.modelId = null;
}

function applyContactLinks() {
  const phone = siteConfig.phoneDisplay;
  const wa = "https://wa.me/" + siteConfig.whatsappNumber;
  const tel = "tel:+" + siteConfig.whatsappNumber;
  const mail = "mailto:" + siteConfig.contactEmail;
  const set = (sel, href, text) => {
    const node = $(sel);
    if (!node) return;
    node.href = href;
    if (text) node.textContent = text;
  };
  set("#header-phone", tel, phone);
  set("#contact-whatsapp", wa, "WhatsApp · " + phone);
  set("#contact-phone", tel, phone);
  set("#contact-email", mail, siteConfig.contactEmail);
  set("#footer-phone", tel, phone);
  set("#footer-email", mail, siteConfig.contactEmail);
}

/* ---------- Visor del reloj montado ---------- */
function affineLayer(el, cx, cy, dcx, dcy, sx, sy, rotDeg) {
  el.style.left = "0";
  el.style.top = "0";
  el.style.width = "100%";
  el.style.height = "100%";
  el.style.transformOrigin = dcx * 100 + "% " + dcy * 100 + "%";
  // Proyección: el círculo se aplasta sobre el eje phi (rotDeg) de la elipse de la foto y el contenido
  // (las 12) gira solo el ángulo spinDeg de la caja en el plano: rotate(phi) scale rotate(spin - phi)
  const phi = rotDeg || 0;
  const spin = arguments.length > 7 && arguments[7] != null ? arguments[7] : phi;
  el.style.transform = "translate(" + (cx - dcx) * 100 + "%, " + (cy - dcy) * 100 + "%) rotate(" + phi + "deg) scale(" + sx + ", " + sy + ") rotate(" + (spin - phi) + "deg)";
}

function braceletStyle(b) {
  const cat = b ? (b.category || b.id) : "jubilee";
  const name = ((b && b.name) || "").toLowerCase();
  const id = (b && b.id) || "";
  if (cat === "caucho") return { cat, finish: "caucho" };
  if (cat === "cuero") {
    let c = ["#7a4a26", "#9a6236", "#5a3319", "#e0c49a"]; // cognac
    if (/negro/.test(name)) c = ["#141416", "#2a2a2d", "#0b0b0c", "#b9a98c"];
    else if (/azul/.test(name)) c = ["#1d2b4a", "#2f4470", "#131d36", "#c9b48a"];
    else if (/oliva/.test(name)) c = ["#4f5232", "#6b6d45", "#383a22", "#e0d3b0"];
    else if (/gris/.test(name)) c = ["#6d6a64", "#8a867f", "#4f4d49", "#e6dcc8"];
    else if (/oscuro|chocolate/.test(name)) c = ["#3a2216", "#553423", "#28160d", "#c9a77c"];
    else if (/claro/.test(name)) c = ["#a8703d", "#c48a52", "#7d4f27", "#f0dcbc"];
    return { cat, finish: "cuero", c, bid: id };
  }
  let finish = "steel";
  if (/bicolor.*rosa/.test(name)) finish = "two-rose";
  else if (/bicolor/.test(name)) finish = "two-gold";
  else if (/oro rosa/.test(name)) finish = "rose";
  else if (/dorado/.test(name)) finish = "gold";
  else if (/negro/.test(name)) finish = "black";
  const oyster = /oyster/.test(name) || /^BRAZ-JUB-2[1-9]$/.test(id) && !/jubilee/.test(name);
  return { cat: "jubilee", finish, links: oyster ? 3 : 5, bid: id };
}

const METAL = {
  steel: { side: ["#8d9299", "#e6e8eb", "#b4b9c0", "#f4f5f7"], mid: ["#8d9299", "#e6e8eb", "#b4b9c0", "#f4f5f7"], line: "#6f747b", midLine: "#7c8188" },
  "two-gold": { side: ["#8d9299", "#e6e8eb", "#b4b9c0", "#f4f5f7"], mid: ["#a67c1e", "#f1d27a", "#d4a93a", "#fbe9a8"], line: "#6f747b", midLine: "#9a7420" },
  "two-rose": { side: ["#8d9299", "#e6e8eb", "#b4b9c0", "#f4f5f7"], mid: ["#a8664f", "#f2c3b0", "#d68d74", "#fbe0d4"], line: "#6f747b", midLine: "#9c6049" },
  gold: { side: ["#a67c1e", "#f1d27a", "#d4a93a", "#fbe9a8"], mid: ["#a67c1e", "#f1d27a", "#d4a93a", "#fbe9a8"], line: "#8f6a18", midLine: "#9a7420" },
  rose: { side: ["#a8664f", "#f2c3b0", "#d68d74", "#fbe0d4"], mid: ["#a8664f", "#f2c3b0", "#d68d74", "#fbe0d4"], line: "#94583f", midLine: "#9c6049" },
  black: { side: ["#0d0d0f", "#3a3b40", "#1d1e21", "#4a4b51"], mid: ["#0d0d0f", "#3a3b40", "#1d1e21", "#4a4b51"], line: "#050506", midLine: "#2a2b2f" },
};

function braceletSvg(bracelet, cx, cy, rx, ry, rotDeg) {
  const st = typeof bracelet === "string" ? braceletStyle({ id: bracelet, category: bracelet }) : braceletStyle(bracelet);
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1 1");
  svg.setAttribute("class", "viewer-layer layer-strap");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("data-bracelet", (bracelet && bracelet.id) || String(bracelet));
  svg.setAttribute("data-finish", st.finish + (st.links ? "-" + st.links : ""));
  const uid = "b" + Math.random().toString(36).slice(2, 8);
  const wTop = rx * 1.02, wEnd = rx * 0.86;
  const yTop = cy - ry * 0.55, yBot = cy + ry * 0.55;
  const band = (w1, w2, y1, y2) => "M" + (cx - w1) + "," + y1 + " L" + (cx + w1) + "," + y1 + " L" + (cx + w2) + "," + y2 + " L" + (cx - w2) + "," + y2 + " Z";
  const grad = (gid, c) => '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="0.2" stop-color="' + c[1] + '"/><stop offset="0.45" stop-color="' + c[2] + '"/><stop offset="0.6" stop-color="' + c[3] + '"/><stop offset="0.85" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[0] + '"/></linearGradient>';
  let defs = "", body = "";
  if (st.cat === "jubilee") {
    const m = METAL[st.finish] || METAL.steel;
    const oyster = st.links === 3;
    const midFrac = oyster ? 0.5 : 0.3; // mitad del ancho ocupada por los eslabones centrales (Oyster 1 central ancho, Jubilee 3 centrales)
    defs = grad(uid + "s", m.side) + grad(uid + "m", m.mid);
    // bandas: laterales
    body += '<path d="' + band(wTop, wEnd, yTop, -0.02) + '" fill="url(#' + uid + 's)"/>';
    body += '<path d="' + band(wTop, wEnd, yBot, 1.02) + '" fill="url(#' + uid + 'm)"/>'.replace(uid + "m", uid + "s");
    // centro
    const cb = (f1, f2, y1, y2) => "M" + (cx - wTop * f1) + "," + y1 + " L" + (cx + wTop * f1) + "," + y1 + " L" + (cx + wEnd * f2) + "," + y2 + " L" + (cx - wEnd * f2) + "," + y2 + " Z";
    if (st.finish.startsWith("two")) {
      body += '<path d="' + cb(midFrac, midFrac, yTop, -0.02) + '" fill="url(#' + uid + 'm)"/>';
      body += '<path d="' + cb(midFrac, midFrac, yBot, 1.02) + '" fill="url(#' + uid + 'm)"/>';
    }
    // separaciones entre eslabones (columnas)
    const cols = oyster ? [-0.5, 0.5] : [-0.6, -0.3, 0.3, 0.6];
    cols.forEach((f) => {
      body += '<path d="M' + (cx + wTop * f) + ',' + yTop + ' L' + (cx + wEnd * f) + ',-0.02 M' + (cx + wTop * f) + ',' + yBot + ' L' + (cx + wEnd * f) + ',1.02" stroke="' + m.midLine + '" stroke-width="0.0035"/>';
    });
    // separaciones entre filas
    const step = oyster ? 0.06 : 0.035;
    for (let y = yTop - step; y > -0.02; y -= step) body += '<path d="M' + (cx - wTop) + ',' + y + ' L' + (cx + wTop) + ',' + y + '" stroke="' + m.line + '" stroke-width="0.004"/>';
    for (let y = yBot + step; y < 1.02; y += step) body += '<path d="M' + (cx - wTop) + ',' + y + ' L' + (cx + wTop) + ',' + y + '" stroke="' + m.line + '" stroke-width="0.004"/>';
    body += '<path d="' + band(wTop, wEnd, yTop, -0.02) + '" fill="none" stroke="' + m.line + '" stroke-width="0.003"/>';
    body += '<path d="' + band(wTop, wEnd, yBot, 1.02) + '" fill="none" stroke="' + m.line + '" stroke-width="0.003"/>';
  } else if (st.cat === "caucho") {
    defs = grad(uid, ["#0b0c0e", "#2c2f34", "#1a1c20", "#2c2f34"]);
    body += '<path d="' + band(wTop, wEnd, yTop, -0.02) + '" fill="url(#' + uid + ')"/>';
    body += '<path d="' + band(wTop, wEnd, yBot, 1.02) + '" fill="url(#' + uid + ')"/>';
    for (let k = -4; k <= 4; k++) {
      const x1 = cx + k * wTop * 0.2, x2 = cx + k * wEnd * 0.2;
      body += '<path d="M' + x1 + ',' + yTop + ' L' + x2 + ',-0.02 M' + x1 + ',' + yBot + ' L' + x2 + ',1.02" stroke="#3a3e45" stroke-width="0.006" opacity="0.8"/>';
    }
  } else {
    const c = st.c;
    defs = grad(uid, c);
    body += '<path d="' + band(wTop, wEnd * 0.92, yTop, -0.02) + '" fill="url(#' + uid + ')"/>';
    body += '<path d="' + band(wTop, wEnd * 0.92, yBot, 1.02) + '" fill="url(#' + uid + ')"/>';
    const s = ' stroke="' + c[3] + '" stroke-width="0.004" stroke-dasharray="0.012 0.009" fill="none"';
    body += '<path d="M' + (cx - wTop * 0.86) + ',' + yTop + ' L' + (cx - wEnd * 0.78) + ',-0.02"' + s + '/><path d="M' + (cx + wTop * 0.86) + ',' + yTop + ' L' + (cx + wEnd * 0.78) + ',-0.02"' + s + '/>';
    body += '<path d="M' + (cx - wTop * 0.86) + ',' + yBot + ' L' + (cx - wEnd * 0.78) + ',1.02"' + s + '/><path d="M' + (cx + wTop * 0.86) + ',' + yBot + ' L' + (cx + wEnd * 0.78) + ',1.02"' + s + '/>';
  }
  // extremos redondeados y end-links junto a las asas
  const capFill = st.cat === "jubilee" ? "url(#" + uid + (st.finish.startsWith("two") ? "m" : "s") + ")" : "url(#" + uid + ")";
  const capStroke = st.cat === "jubilee" ? (METAL[st.finish] || METAL.steel).line : st.cat === "caucho" ? "#050506" : st.c[2];
  body += '<ellipse cx="' + cx + '" cy="-0.02" rx="' + wEnd + '" ry="0.018" fill="' + capFill + '" stroke="' + capStroke + '" stroke-width="0.002"/>';
  body += '<ellipse cx="' + cx + '" cy="1.02" rx="' + wEnd + '" ry="0.018" fill="' + capFill + '" stroke="' + capStroke + '" stroke-width="0.002"/>';
  body += '<path d="' + band(wTop * 1.04, wTop, yTop - 0.012, yTop + 0.004) + '" fill="' + capFill + '" stroke="' + capStroke + '" stroke-width="0.0025"/>';
  body += '<path d="' + band(wTop * 1.04, wTop, yBot + 0.012, yBot - 0.004) + '" fill="' + capFill + '" stroke="' + capStroke + '" stroke-width="0.0025"/>';
  svg.innerHTML = "<defs>" + defs + '</defs><g transform="rotate(' + rotDeg + " " + cx + " " + cy + ')">' + body + "</g>";
  return svg;
}

function dialShadeSvg(dcx, dcy, drx, dry) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1 1");
  svg.setAttribute("class", "viewer-layer layer-shade");
  svg.setAttribute("aria-hidden", "true");
  const id = "s" + Math.random().toString(36).slice(2, 8);
  svg.innerHTML = '<defs><radialGradient id="' + id + '" cx="50%" cy="50%" r="50%"><stop offset="0.78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.38"/></radialGradient>'
    + '<clipPath id="' + id + 'c"><ellipse cx="' + dcx + '" cy="' + dcy + '" rx="' + drx + '" ry="' + dry + '"/></clipPath></defs>'
    + '<ellipse clip-path="url(#' + id + 'c)" cx="' + dcx + '" cy="' + dcy + '" rx="' + drx + '" ry="' + dry + '" fill="url(#' + id + ')"/>';
  return svg;
}

let bezelGeom = {};


/* ===== EKO-50: lienzo frontal unificado estilo Kickflip (1000x1000, centro 500,500) ===== */
const KF_C = 0.5, KF_RD = 0.248, KF_RB = 0.330;
const KF_METAL = {
  steel: ["#7d828a", "#f2f3f5", "#b9bec5", "#ffffff", "#5d626a"],
  black: ["#0c0c0e", "#3d3f45", "#1c1d21", "#55585f", "#050506"],
  gold: ["#9c7418", "#f6dc86", "#d4aa3c", "#fff1b8", "#6f5210"],
  rose: ["#9d5f49", "#f6cdbd", "#d8927a", "#ffe6dc", "#6e3f30"],
  bronze: ["#6e4a2a", "#c8956a", "#9a6a42", "#e2b890", "#4a3019"],
  titanium: ["#6b6e72", "#c9cccf", "#96999d", "#e3e5e7", "#4a4d50"],
};
function kfCaseStyle(item) {
  const n = ((item && item.name) || "").toLowerCase();
  let metal = "steel";
  if (/pvd/.test(n)) metal = "black";
  else if (/oro rosa/.test(n)) metal = "rose";
  else if (/\boro\b/.test(n)) metal = "gold";
  else if (/bronce/.test(n)) metal = "bronze";
  else if (/titanio/.test(n)) metal = "titanium";
  let shape = "round";
  if (/coj/.test(n)) shape = "cushion";
  else if (/cuadrad/.test(n)) shape = "square";
  let chapter = null;
  if (/chapter rojo|bisel rojo/.test(n)) chapter = "#a81d27";
  else if (/naranja/.test(n)) chapter = "#d9651b";
  else if (/amarillo|dorado/.test(n)) chapter = "#c9a032";
  else if (/verde/.test(n)) chapter = "#1f6b3a";
  else if (/azul/.test(n)) chapter = "#1d3f7a";
  return { metal, shape, chapter };
}
function kfSvg(cls) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1 1");
  svg.setAttribute("class", "viewer-layer " + cls);
  svg.setAttribute("aria-hidden", "true");
  return svg;
}
function kfCaseSvg(item, withStockBezel) {
  const st = kfCaseStyle(item);
  const m = KF_METAL[st.metal];
  const uid = "k" + Math.random().toString(36).slice(2, 8);
  const svg = kfSvg("layer-case layer-case-kf");
  svg.setAttribute("data-case", item.id);
  svg.setAttribute("data-metal", st.metal);
  const C = KF_C;
  const g = (id, horiz) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horiz ? 1 : 0) + '" y2="' + (horiz ? 0 : 1) + '"><stop offset="0" stop-color="' + m[0] + '"/><stop offset="0.22" stop-color="' + m[1] + '"/><stop offset="0.5" stop-color="' + m[2] + '"/><stop offset="0.72" stop-color="' + m[3] + '"/><stop offset="1" stop-color="' + m[0] + '"/></linearGradient>';
  let defs = g(uid + "h", true) + g(uid + "v", false)
    + '<radialGradient id="' + uid + 'r" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="' + m[3] + '"/><stop offset="0.55" stop-color="' + m[2] + '"/><stop offset="1" stop-color="' + m[0] + '"/></radialGradient>';
  let body = "";
  const lugFill = "url(#" + uid + "v)";
  if (st.shape === "round") {
    // asas
    const lug = (sx) => "M" + (C + sx * 0.215) + ",0.30 L" + (C + sx * 0.150) + ",0.125 Q" + (C + sx * 0.140) + ",0.105 " + (C + sx * 0.118) + ",0.105 L" + (C + sx * 0.100) + ",0.30 Z";
    const lugB = (sx) => "M" + (C + sx * 0.215) + ",0.70 L" + (C + sx * 0.150) + ",0.875 Q" + (C + sx * 0.140) + ",0.895 " + (C + sx * 0.118) + ",0.895 L" + (C + sx * 0.100) + ",0.70 Z";
    [-1, 1].forEach((sx) => { body += '<path d="' + lug(sx) + '" fill="' + lugFill + '" stroke="' + m[4] + '" stroke-width="0.003"/>'; body += '<path d="' + lugB(sx) + '" fill="' + lugFill + '" stroke="' + m[4] + '" stroke-width="0.003"/>'; });
    // protectores de corona y corona a las 3h
    body += '<path d="M0.80,0.445 L0.872,0.452 Q0.888,0.456 0.888,0.470 L0.888,0.482 L0.80,0.482 Z" fill="' + lugFill + '" stroke="' + m[4] + '" stroke-width="0.003"/>';
    body += '<path d="M0.80,0.555 L0.872,0.548 Q0.888,0.544 0.888,0.530 L0.888,0.518 L0.80,0.518 Z" fill="' + lugFill + '" stroke="' + m[4] + '" stroke-width="0.003"/>';
    body += '<rect x="0.845" y="0.474" width="0.050" height="0.052" rx="0.008" fill="url(#' + uid + 'h)" stroke="' + m[4] + '" stroke-width="0.003"/>';
    for (let k = 0; k < 5; k++) body += '<path d="M' + (0.852 + k * 0.009) + ',0.476 L' + (0.852 + k * 0.009) + ',0.524" stroke="' + m[4] + '" stroke-width="0.0018"/>';
    // cuerpo
    body += '<circle cx="' + C + '" cy="' + C + '" r="0.362" fill="url(#' + uid + 'r)" stroke="' + m[4] + '" stroke-width="0.004"/>';
    body += '<circle cx="' + C + '" cy="' + C + '" r="0.346" fill="none" stroke="' + m[1] + '" stroke-width="0.003" opacity="0.7"/>';
  } else {
    // cojin / cuadrada
    const rr = st.shape === "cushion" ? 0.11 : 0.035;
    const lug = (sx, top) => top
      ? "M" + (C + sx * 0.25) + ",0.26 L" + (C + sx * 0.20) + ",0.115 L" + (C + sx * 0.13) + ",0.115 L" + (C + sx * 0.12) + ",0.26 Z"
      : "M" + (C + sx * 0.25) + ",0.74 L" + (C + sx * 0.20) + ",0.885 L" + (C + sx * 0.13) + ",0.885 L" + (C + sx * 0.12) + ",0.74 Z";
    [-1, 1].forEach((sx) => { body += '<path d="' + lug(sx, true) + '" fill="' + lugFill + '" stroke="' + m[4] + '" stroke-width="0.003"/>'; body += '<path d="' + lug(sx, false) + '" fill="' + lugFill + '" stroke="' + m[4] + '" stroke-width="0.003"/>'; });
    body += '<rect x="0.845" y="0.474" width="0.046" height="0.052" rx="0.008" fill="url(#' + uid + 'h)" stroke="' + m[4] + '" stroke-width="0.003"/>';
    body += '<rect x="0.138" y="0.138" width="0.724" height="0.724" rx="' + rr + '" fill="url(#' + uid + 'r)" stroke="' + m[4] + '" stroke-width="0.004"/>';
    body += '<rect x="0.156" y="0.156" width="0.688" height="0.688" rx="' + rr * 0.85 + '" fill="none" stroke="' + m[1] + '" stroke-width="0.003" opacity="0.7"/>';
  }
  if (withStockBezel) {
    // bisel de serie: aro metalico estriado/pulido
    body += '<circle cx="' + C + '" cy="' + C + '" r="' + KF_RB + '" fill="url(#' + uid + 'r)" stroke="' + m[4] + '" stroke-width="0.003"/>';
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      body += '<path d="M' + (C + Math.cos(a) * (KF_RD + 0.012)) + ',' + (C + Math.sin(a) * (KF_RD + 0.012)) + ' L' + (C + Math.cos(a) * (KF_RB - 0.004)) + ',' + (C + Math.sin(a) * (KF_RB - 0.004)) + '" stroke="' + m[4] + '" stroke-width="0.0016" opacity="0.45"/>';
    }
    body += '<circle cx="' + C + '" cy="' + C + '" r="' + (KF_RD + 0.004) + '" fill="' + (st.chapter || m[2]) + '" stroke="' + m[4] + '" stroke-width="0.002"/>';
  } else {
    body += '<circle cx="' + C + '" cy="' + C + '" r="' + KF_RB + '" fill="' + m[2] + '"/>';
  }
  // chapter ring interior
  body += '<circle cx="' + C + '" cy="' + C + '" r="' + (KF_RD + 0.001) + '" fill="' + (st.chapter || "#15161a") + '"/>';
  svg.innerHTML = "<defs>" + defs + "</defs>" + body;
  return svg;
}
function kfCrystalSvg() {
  const svg = kfSvg("layer-crystal");
  const uid = "c" + Math.random().toString(36).slice(2, 8);
  svg.innerHTML = '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="0.42" stop-color="#fff" stop-opacity="0.06"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0.04"/></linearGradient>'
    + '<clipPath id="' + uid + 'c"><circle cx="0.5" cy="0.5" r="' + KF_RD + '"/></clipPath></defs>'
    + '<circle clip-path="url(#' + uid + 'c)" cx="0.5" cy="0.5" r="' + KF_RD + '" fill="url(#' + uid + ')"/>'
    + '<path clip-path="url(#' + uid + 'c)" d="M0.25,0.30 Q0.40,0.22 0.56,0.27 Q0.40,0.30 0.27,0.40 Z" fill="#fff" opacity="0.10"/>';
  return svg;
}
function kfSet(el) {
  el.style.left = "0"; el.style.top = "0"; el.style.width = "100%"; el.style.height = "100%";
  el.style.transform = ""; el.style.transformOrigin = "";
}

function paintWatch(viewer) {
  viewer.innerHTML = "";
  if (isModelOrder()) {
    const model = selectedModel();
    const img = document.createElement("img");
    img.src = model.image;
    img.alt = model.name;
    img.className = "viewer-model";
    viewer.append(img);
    return model.name + " · " + model.id;
  }
  const base = baseCase();
  const dial = selectedDial();
  const hands = selectedHands();
  const bezel = selectedBezel();
  if (!base && !dial) {
    viewer.innerHTML = '<p class="viewer-empty">' + t("Elige las piezas y aquí verás tu reloj montado.") + "</p>";
  } else {
    const addLayer = (item, cls, src) => {
      const img = document.createElement("img");
      img.src = src || layerSrc(item);
      img.alt = "";
      img.className = "viewer-layer " + cls;
      img.onerror = () => { img.onerror = null; img.src = item.image; };
      viewer.append(img);
      return img;
    };
    // z0 brazalete/correa (paso 1 conjunto o paso 4)
    const bracelet = selectedBracelet();
    if (base && bracelet) {
      const strap = braceletSvg(bracelet, KF_C, KF_C, 0.125, 0.30, 0);
      viewer.append(strap);
    }
    // z1 caja frontal unificada
    if (base) viewer.append(kfCaseSvg(base, !bezel));
    // z2 esfera real, circulo exacto r=248
    if (dial) {
      const img = addLayer(dial, "layer-dial");
      const dg = geometry[dial.id] || { cx: 0.5, cy: 0.5, rx: 0.43, ry: 0.43 };
      const dcx = dg.cx, dcy = dg.cy;
      const drx = dg.rx || dg.r || 0.43, dry = dg.ry || dg.r || 0.43;
      affineLayer(img, KF_C, KF_C, dcx, dcy, KF_RD / drx, KF_RD / dry, 0, 0);
      img.style.clipPath = "circle(" + (Math.max(drx, dry) * 100 + 0.3) + "% at " + dcx * 100 + "% " + dcy * 100 + "%)";
      const shade = dialShadeSvg(dcx, dcy, drx, dry);
      viewer.append(shade);
      affineLayer(shade, KF_C, KF_C, dcx, dcy, KF_RD / drx, KF_RD / dry, 0, 0);
    }
    // z3 bisel real entre r=248 y r=330
    if (bezel && base) {
      const bg = bezelGeom[bezel.id] || { ro: 0.95 };
      const bo = (bg.ro || 0.95) / 2;
      const img = addLayer(bezel, "layer-bezel", "./media-layers/bezels/" + bezel.id + ".png");
      affineLayer(img, KF_C, KF_C, 0.5, 0.5, KF_RB / bo, KF_RB / bo, 0, 0);
    }
    // z4 agujas 10:10
    if (hands && (dial || base)) {
      const svg = mountedHandsSvg(hands, KF_C, KF_C, dial ? KF_RD : KF_RD);
      kfSet(svg);
      viewer.append(svg);
    }
    // z5 brillo de cristal
    if (dial || base) viewer.append(kfCrystalSvg());
  }
  const bracelet2 = selectedBracelet();
  const parts = [base && base.id, bracelet2 && bracelet2.id, bezel && bezel.id, dial && dial.id, hands && hands.id].filter(Boolean);
  return parts.length ? (getLang() === "en" ? "Assembly: " : "Montaje: ") + parts.join(" + ") : t("Vista previa del montaje");
}

function paintWatchLegacy(viewer) {
  viewer.innerHTML = "";
  if (isModelOrder()) {
    const model = selectedModel();
    const img = document.createElement("img");
    img.src = model.image;
    img.alt = model.name;
    img.className = "viewer-model";
    viewer.append(img);
    return model.name + " \u00b7 " + model.id;
  }
  const base = baseCase();
  const dial = selectedDial();
  const hands = selectedHands();
  const bezel = selectedBezel();
  if (!base && !dial) {
    viewer.innerHTML = '<p class="viewer-empty">' + t("Elige las piezas y aqu\u00ed ver\u00e1s tu reloj montado.") + "</p>";
  } else {
    const addLayer = (item, cls, src) => {
      const img = document.createElement("img");
      img.src = src || layerSrc(item);
      img.alt = "";
      img.className = "viewer-layer " + cls;
      img.onerror = () => { img.onerror = null; img.src = item.image; };
      viewer.append(img);
      return img;
    };
    const g = base ? geometry[base.id] : null;
    const cx = g ? g.cx : 0.5;
    const cy = g ? g.cy : 0.5;
    const rx = g ? (g.rx ?? g.r ?? 0.3) : 0.4;
    const ry = g ? (g.ry ?? g.r ?? 0.3) : 0.4;
    const rot = g ? (g.rot ?? 0) : 0;
    const ratio = Math.min(rx, ry) / Math.max(rx, ry);
    const rotEff = rot; // ángulo del eje de la elipse interior
    const spin = g ? (g.spin ?? 0) : 0;
    const tiltRot = g && ratio >= 0.8 ? 0 : rot;
    // z0 correa/brazalete (solo caja sola + brazalete del paso 4)
    const bracelet = selectedBracelet();
    if (base && g && state.mode === "separate" && bracelet) {
      viewer.append(braceletSvg(bracelet, cx, cy, rx, ry, tiltRot));
    }
    // z1 caja
    if (base) {
      const img = addLayer(base, "layer-case");
      img.style.inset = "0";
      img.style.width = "100%";
      img.style.height = "100%";
    }
    let dcx = 0.5, dcy = 0.5, sx = 1, sy = 1, drx = 0.43, dry = 0.43;
    // z2 esfera
    if (dial) {
      const img = addLayer(dial, "layer-dial");
      const dg = geometry[dial.id] || { cx: 0.5, cy: 0.5, rx: 0.43, ry: 0.43 };
      dcx = dg.cx; dcy = dg.cy;
      drx = dg.rx || dg.r || 0.43;
      dry = dg.ry || dg.r || 0.43;
      sx = g ? rx / drx : 0.4 / drx;
      sy = g ? ry / dry : 0.4 / dry;
      if (g) affineLayer(img, cx, cy, dcx, dcy, sx, sy, rotEff, spin);
      else affineLayer(img, 0.5, 0.5, dcx, dcy, sx, sy, 0);
      if (!g) img.style.clipPath = "circle(44% at 50% 50%)";
      const shade = dialShadeSvg(dcx, dcy, drx, dry);
      viewer.append(shade);
      if (g) affineLayer(shade, cx, cy, dcx, dcy, sx, sy, rotEff, spin);
      else affineLayer(shade, 0.5, 0.5, dcx, dcy, sx, sy, 0);
    }
    // z3 bisel elegido, alineado sobre el bisel de la caja
    if (bezel && base && g) {
      const bg = bezelGeom[bezel.id] || { ro: 0.95 };
      const bo = (bg.ro || 0.95) / 2;
      const img = addLayer(bezel, "layer-bezel", "./media-layers/bezels/" + bezel.id + ".png");
      if (g.brx) {
        // elipse exterior del bisel de la caja medida en la foto
        affineLayer(img, g.bcx, g.bcy, 0.5, 0.5, g.brx / bo, g.bry / bo, g.brot ?? 0, spin);
      } else {
        const outer = g.bezelOuter ?? 1.4;
        affineLayer(img, cx, cy, 0.5, 0.5, (rx * outer) / bo, (ry * outer) / bo, rotEff, spin);
      }
    }
    // z4 agujas montadas
    if (hands && (dial || base)) {
      const svg = mountedHandsSvg(hands, dcx, dcy, dial ? drx : 0.43);
      viewer.append(svg);
      if (dial) affineLayer(svg, g ? cx : 0.5, g ? cy : 0.5, dcx, dcy, sx, sy, g ? rotEff : 0, g ? spin : 0);
      else affineLayer(svg, cx, cy, 0.5, 0.5, rx / 0.43, ry / 0.43, rotEff, spin);
    }
  }
  const bracelet = selectedBracelet();
  const parts = [base && base.id, state.mode === "separate" && bracelet && bracelet.id, bezel && bezel.id, dial && dial.id, hands && hands.id].filter(Boolean);
  return parts.length ? (getLang() === "en" ? "Assembly: " : "Montaje: ") + parts.join(" + ") : t("Vista previa del montaje");
}

function renderViewer() {
  els.viewerHands.hidden = true;
  els.viewerHint.textContent = paintWatch(els.viewer);
  if (isModelOrder()) return;
  const hands = selectedHands();
  const bezel = selectedBezel();
  const brPhoto = state.mode === "separate" ? selectedBracelet() : null;
  if ((hands || bezel || (brPhoto && brPhoto.image)) && (baseCase() || selectedDial())) {
    els.viewerHands.hidden = false;
    els.viewerHands.innerHTML = "";
    if (bezel) {
      const img = document.createElement("img");
      img.src = bezel.image;
      img.alt = bezel.name;
      const txt = document.createElement("div");
      txt.innerHTML = "<strong></strong><small></small>";
      txt.querySelector("strong").textContent = t("Bisel elegido");
      txt.querySelector("small").textContent = bezel.name + " \u00b7 " + bezel.id;
      els.viewerHands.append(img, txt);
    }
    if (hands) {
      const img = document.createElement("img");
      img.src = hands.image;
      img.alt = hands.name;
      const txt = document.createElement("div");
      txt.innerHTML = "<strong></strong><small></small>";
      txt.querySelector("strong").textContent = t("Agujas elegidas");
      txt.querySelector("small").textContent = hands.name + " \u00b7 " + hands.id;
      els.viewerHands.append(img, txt);
    }
    if (brPhoto && brPhoto.image) {
      const img = document.createElement("img");
      img.src = brPhoto.image;
      img.alt = brPhoto.name;
      const txt = document.createElement("div");
      txt.innerHTML = "<strong></strong><small></small>";
      txt.querySelector("strong").textContent = t("Brazalete elegido");
      txt.querySelector("small").textContent = brPhoto.name + " \u00b7 " + brPhoto.id;
      els.viewerHands.append(img, txt);
    }
  }
}

/* ---------- Pasos ---------- */
function stepDone(step) {
  if (step === 1) return state.mode === "set" && Boolean(state.setId);
  if (step === 2) return state.mode === "separate" && Boolean(state.caseId);
  if (step === 3) return Boolean(baseCase());
  if (step === 4) return Boolean(selectedBracelet());
  if (step === 5) return Boolean(state.dialId);
  if (step === 6) return Boolean(state.handId);
  return configComplete();
}

function renderSteps() {
  els.steps.querySelectorAll("button").forEach((button) => {
    const step = Number(button.dataset.step);
    button.classList.toggle("is-active", step === state.step);
    button.classList.toggle("is-done", stepDone(step));
  });
}

function tabButton(label, active, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = t(label);
  button.classList.toggle("is-active", active);
  button.addEventListener("click", onClick);
  return button;
}

function optionButton(item, selected, onClick, extra) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "option";
  button.classList.toggle("is-selected", selected);
  if (item.image) {
    const img = document.createElement("img");
    img.src = item.image;
    img.alt = item.name;
    img.loading = "lazy";
    button.append(img);
  } else {
    const sw = document.createElement("span");
    sw.className = "bracelet-swatch bracelet-" + item.id;
    sw.setAttribute("aria-hidden", "true");
    button.append(sw);
    button.classList.add("option-text");
  }
  const name = document.createElement("span");
  name.textContent = t(item.name);
  const small = document.createElement("small");
  small.textContent = item.image ? item.id : t(item.note || "");
  button.append(name, small);
  if (extra) {
    const tag = document.createElement("small");
    tag.className = "option-extra";
    tag.textContent = extra;
    button.append(tag);
  }
  button.addEventListener("click", onClick);
  return button;
}

function note(text) {
  els.stepNote.textContent = text || "";
  els.stepNote.hidden = !text;
}

function renderTabs() {
  els.tabs.innerHTML = "";
  els.tabs.hidden = false;
  const s = state.step;
  if (s === 1) {
    catalog.caseCategories.filter((c) => c.id !== "solo").forEach((c) => {
      els.tabs.append(tabButton(c.label, c.id === state.setCategory, () => { state.setCategory = c.id; render(); }));
    });
  } else if (s === 4 && !(state.mode === "set" && selectedSet())) {
    (catalog.braceletCategories || []).forEach((c) => {
      els.tabs.append(tabButton(t(c.label), c.id === state.braceletCategory, () => { state.braceletCategory = c.id; render(); }));
    });
  } else if (s === 3 && baseCase()) {
    catalog.bezelCategories.forEach((c) => {
      els.tabs.append(tabButton(t(c.label), c.id === state.bezelCategory, () => { state.bezelCategory = c.id; render(); }));
    });
  } else if (s === 5) {
    catalog.dialCategories.forEach((c) => {
      els.tabs.append(tabButton(c.label, c.id === state.dialCategory, () => { state.dialCategory = c.id; render(); }));
    });
  } else if (s === 6) {
    catalog.handCategories.forEach((c) => {
      els.tabs.append(tabButton(c.label, c.id === state.handCategory, () => { state.handCategory = c.id; render(); }));
    });
  } else {
    els.tabs.hidden = true;
  }
}

function renderOptions() {
  els.grid.innerHTML = "";
  els.summaryStep.hidden = true;
  els.grid.hidden = false;
  const s = state.step;
  note("");

  if (s === 1) {
    note(t("Elige un conjunto de caja con brazalete (Jubilee o Caucho). Si prefieres combinar por separado, elige la caja en el paso 2 y el brazalete en el paso 4."));
    catalog.cases.filter((c) => c.category === state.setCategory).forEach((item) => {
      els.grid.append(optionButton(item, state.mode === "set" && item.id === state.setId, () => {
        state.mode = "set";
        state.setId = item.id;
        state.caseId = null;
        state.braceletId = null;
        customOrder();
        render();
      }));
    });
    return;
  }

  if (s === 2) {
    note(state.mode === "set"
      ? t("Tienes elegido un conjunto de caja y brazalete (paso 1). Si eliges aquí una caja sola, pasarás a combinar caja + brazalete por separado.")
      : t("Elige la caja sola y después el brazalete en el paso 4 (Jubilee, Caucho o Cuero)."));
    catalog.cases.filter((c) => c.category === "solo").forEach((item) => {
      els.grid.append(optionButton(item, state.mode === "separate" && item.id === state.caseId, () => {
        state.mode = "separate";
        state.caseId = item.id;
        state.setId = null;
        customOrder();
        render();
      }));
    });
    return;
  }

  if (s === 3) {
    const base = baseCase();
    if (!base) {
      note(t("Elige primero un conjunto (paso 1) o una caja (paso 2); después podrás elegir el bisel."));
      return;
    }
    note(t("Elige un bisel del catálogo o deja el que trae la caja."));
    const keep = { id: "keep", name: t("Bisel de la caja (incluido)"), image: base.image };
    els.grid.append(optionButton(keep, !state.bezelId, () => { state.bezelId = null; customOrder(); render(); }));
    (catalog.bezels || []).filter((b) => b.category === state.bezelCategory).forEach((item) => {
      els.grid.append(optionButton(item, item.id === state.bezelId, () => {
        state.bezelId = item.id;
        customOrder();
        render();
      }));
    });
    return;
  }

  if (s === 4) {
    if (state.mode === "set" && selectedSet()) {
      const b = selectedBracelet();
      note((getLang() === "en" ? "The bracelet is included in the chosen set" : "El brazalete va incluido en el conjunto elegido") + (b ? " (" + t(b.name) + ")" : "") + ". " + t("Si quieres otro brazalete, elige una caja sola en el paso 2 y después el brazalete aquí."));
      const card = document.createElement("div");
      card.className = "included-card";
      const img = document.createElement("img");
      img.src = selectedSet().image;
      img.alt = "";
      const div = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = t(b ? b.name : "Brazalete") + " " + t("incluido");
      const small = document.createElement("small");
      small.textContent = t("Conjunto") + " " + selectedSet().name + " · " + selectedSet().id;
      div.append(strong, small);
      card.append(img, div);
      els.grid.append(card);
      return;
    }
    note(state.caseId
      ? t("Elige el brazalete o la correa para tu caja: Jubilee, Caucho o Cuero.")
      : t("Elige el brazalete o la correa (Jubilee, Caucho o Cuero). Si aún no has elegido caja, hazlo en el paso 1 (conjunto) o en el paso 2 (caja sola)."));
    BRACELETS.filter((b) => !b.category || b.category === state.braceletCategory).forEach((b) => {
      els.grid.append(optionButton(b, state.mode === "separate" && state.braceletId === b.id, () => {
        state.mode = "separate";
        state.setId = null;
        state.braceletId = b.id;
        customOrder();
        render();
      }));
    });
    return;
  }

  if (s === 5) {
    note(t("Relojería automática Seiko NH. El precio se calcula según la esfera: NH35 (sin ventana o solo fecha) 200 € · NH36 (día y fecha) 250 € · NH38 Nautilus 250 €."));
    catalog.dials.filter((d) => d.category === state.dialCategory).forEach((item) => {
      const m = movementForDial(item);
      els.grid.append(optionButton(item, item.id === state.dialId, () => {
        state.dialId = item.id;
        customOrder();
        render();
      }, m.calibre + " · " + formatPrice(m.price)));
    });
    return;
  }

  if (s === 6) {
    catalog.hands.filter((h) => h.category === state.handCategory).forEach((item) => {
      els.grid.append(optionButton(item, item.id === state.handId, () => {
        state.handId = item.id;
        customOrder();
        render();
      }));
    });
    return;
  }

  els.grid.hidden = true;
  els.summaryStep.hidden = false;
  els.summaryStep.innerHTML = "";
  const title = document.createElement("h3");
  title.textContent = t("Revisa tu configuración");
  const sv = document.createElement("div");
  sv.className = "watch-viewer summary-viewer";
  paintWatch(sv);
  const layout = document.createElement("div");
  layout.className = "summary-step-layout";
  const details = document.createElement("div");
  details.append(buildSummaryFragment());
  layout.append(sv, details);
  els.summaryStep.append(title, layout);
  const cal = document.createElement("p");
  cal.className = "calibre";
  cal.textContent = calibreText();
  const price = document.createElement("p");
  price.className = "price";
  price.textContent = priceText();
  els.summaryStep.append(cal, price);
  if (!configComplete() && !isModelOrder()) {
    const miss = document.createElement("p");
    miss.className = "missing";
    miss.textContent = (getLang() === "en" ? "Still to choose: " : "Falta elegir: ") + missingText() + ".";
    els.summaryStep.append(miss);
  }
}

function line(label, item, fallback) {
  const row = document.createElement("div");
  row.className = "summary-line";
  const media = document.createElement("div");
  const text = document.createElement("div");
  const strong = document.createElement("strong");
  const small = document.createElement("small");
  if (item) {
    if (item.image) {
      const img = document.createElement("img");
      img.src = item.image;
      img.alt = "";
      media.append(img);
    } else {
      const sw = document.createElement("span");
      sw.className = "bracelet-swatch bracelet-" + item.id;
      sw.setAttribute("aria-hidden", "true");
      media.append(sw);
    }
    strong.textContent = t(item.name);
    small.textContent = t(label) + (item.image ? " · " + item.id : "");
  } else {
    strong.textContent = t(label);
    small.textContent = fallback ? t(fallback) : t("Sin elegir");
  }
  text.append(strong, small);
  row.append(media, text);
  return row;
}

function buildSummaryFragment() {
  const wrap = document.createElement("div");
  if (isModelOrder()) {
    wrap.append(line("Modelo", selectedModel()));
    return wrap;
  }
  if (state.mode === "set") wrap.append(line("Caja y brazalete (conjunto)", selectedSet()));
  else wrap.append(line("Caja", selectedCase()));
  const base = baseCase();
  const bz = selectedBezel();
  if (bz) wrap.append(line("Bisel", bz));
  else wrap.append(line("Bisel", base ? { id: base.id, name: t("Bisel de la caja (incluido)"), image: base.image } : null, "Incluido en la caja"));
  if (state.mode !== "set") wrap.append(line("Brazalete", selectedBracelet()));
  wrap.append(line("Esfera", selectedDial()));
  wrap.append(line("Agujas", selectedHands()));
  return wrap;
}

function renderSummary() {
  els.summaryLines.innerHTML = "";
  els.summaryLines.append(buildSummaryFragment());
  els.summaryCalibre.textContent = calibreText();
  els.summaryPrice.textContent = priceText();
  if (isModelOrder()) {
    els.mobileLabel.textContent = selectedModel().id + " · " + priceText();
  } else {
    const chosen = [baseReady(), state.dialId, state.handId].filter(Boolean).length;
    els.mobileLabel.textContent = chosen === 0 ? t("Sin selección") : chosen + (getLang() === "en" ? " of 3 · " : " de 3 · ") + priceText();
  }
  els.preview.textContent = orderSummaryText();
  renderViewer();
}

function renderNav() {
  els.prev.disabled = state.step === 1;
  els.next.textContent = state.step === LAST ? t("Ir al pedido") : t("Siguiente");
}

function render() {
  renderSteps();
  renderTabs();
  renderOptions();
  renderSummary();
  renderNav();
  translateDom();
}

function renderModels() {
  els.modelGrid.innerHTML = "";
  catalog.models.forEach((model, index) => {
    const m = movementForModel(model);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "model-card";
    const img = document.createElement("img");
    img.src = model.image;
    img.alt = model.name;
    img.loading = "lazy";
    const strong = document.createElement("strong");
    strong.textContent = model.name;
    const code = document.createElement("small");
    code.textContent = model.id;
    const p = document.createElement("p");
    p.textContent = model.blurb;
    const extra = document.createElement("small");
    extra.className = "option-extra";
    extra.textContent = "Seiko " + m.calibre + " · " + fmtMoney(m.price);
    card.append(img, strong, code, p, extra);
    card.addEventListener("click", () => openLightbox(index));
    els.modelGrid.append(card);
  });
}

function openLightbox(index) {
  state.lightboxIndex = index;
  const model = catalog.models[index];
  const m = movementForModel(model);
  els.lightbox.hidden = false;
  els.lightboxImage.src = model.image;
  els.lightboxImage.alt = model.name;
  els.lightboxTitle.textContent = model.name;
  els.lightboxCode.textContent = model.id;
  els.lightboxBlurb.textContent = model.blurb;
  els.lightboxPrice.textContent = "Seiko " + m.calibre + " · " + fmtMoney(m.price);
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  els.lightbox.hidden = true;
  document.body.style.overflow = "";
}

function moveLightbox(delta) {
  const total = catalog.models.length;
  openLightbox((state.lightboxIndex + delta + total) % total);
}

function requestModel(model) {
  state.orderKind = "model";
  state.modelId = model.id;
  closeLightbox();
  render();
  $("#pedido").scrollIntoView({ behavior: "smooth" });
  els.name.focus();
}

function goToMissing() {
  state.step = !baseReady() ? (state.mode === "separate" && state.caseId ? 4 : state.mode === "separate" && state.braceletId ? 2 : 1) : !state.dialId ? 5 : 6;
  render();
  $("#configurador").scrollIntoView({ behavior: "smooth" });
  showToast((getLang() === "en" ? "Still to choose: " : "Falta elegir: ") + missingText() + ".");
}

function requestCustom() {
  if (!configComplete()) {
    goToMissing();
    return;
  }
  customOrder();
  render();
  $("#pedido").scrollIntoView({ behavior: "smooth" });
}

function resetConfig() {
  Object.assign(state, {
    step: 1, setId: null, caseId: null, braceletId: null, dialId: null, handId: null,
    modelId: null, orderKind: "custom", mode: null, bezelId: null,
    setCategory: "jubilee", dialCategory: catalog.dialCategories[0].id, handCategory: catalog.handCategories[0].id,
  });
  render();
}

function formValues() {
  return {
    nombre: els.name.value.trim(),
    email: els.email.value.trim(),
    telefono: els.phone.value.trim(),
    notas: els.notes.value.trim(),
  };
}

const ref = (item) => (item ? t(item.name) + " (" + item.id + ")" : t("Sin elegir"));

function orderSummaryText() {
  const v = formValues();
  const en = getLang() === "en";
  const L = (es, eng) => (en ? eng : es);
  const lines = [t("Pedido") + " " + siteConfig.brandName + " · " + t("Relojería automática"), ""];
  if (isModelOrder()) {
    const model = selectedModel();
    lines.push(t("Modelo") + ": " + model.name + " (" + model.id + ")");
    lines.push(model.blurb);
  } else {
    if (state.mode === "set") {
      const b = selectedBracelet();
      lines.push(t("Caja y brazalete (conjunto)") + ": " + ref(selectedSet()) + (b ? " · " + t(b.name) : ""));
    } else {
      lines.push(t("Caja") + ": " + ref(selectedCase()));
      const b = selectedBracelet();
      lines.push(t("Brazalete") + ": " + (b ? t(b.name) + (b.image ? " (" + b.id + ")" : "") : t("Sin elegir")));
    }
    const base = baseCase();
    const bz = selectedBezel();
    lines.push(t("Bisel") + ": " + (bz ? ref(bz) : base ? t("Bisel de la caja (incluido)") + " · " + base.id : t("Sin elegir")));
    lines.push(t("Esfera") + ": " + ref(selectedDial()));
    lines.push(t("Agujas") + ": " + ref(selectedHands()));
  }
  const m = currentMovement();
  lines.push(t("Calibre") + ": " + (m ? "Seiko " + m.calibre + " (" + t(m.detail) + ")" : t("según esfera")));
  lines.push(t("Precio") + ": " + (m ? fmtMoney(m.price) : t("según esfera (desde 200 €)")));
  lines.push(t("Elaboración artesanal en 3 semanas"));
  lines.push("");
  if (v.nombre) lines.push(t("Nombre") + ": " + v.nombre);
  if (v.email) lines.push("Email: " + v.email);
  if (v.telefono) lines.push(t("Teléfono") + ": " + v.telefono);
  if (v.notas) lines.push(t("Notas") + ": " + v.notas);
  return lines.join("\n");
}

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("is-error", isError);
}

function validateForm() {
  const v = formValues();
  if (!v.nombre) {
    setStatus(t("Escribe tu nombre."), true);
    els.name.focus();
    return false;
  }
  if (!v.email && !v.telefono) {
    setStatus(t("Indica un email o un teléfono."), true);
    return false;
  }
  if (state.orderKind === "model" && !selectedModel()) {
    setStatus(t("Elige un modelo o completa el configurador."), true);
    return false;
  }
  if (state.orderKind !== "model" && !configComplete()) {
    setStatus((getLang() === "en" ? "Complete your configuration (missing: " : "Completa tu configuración (falta: ") + missingText() + (getLang() === "en" ? ") or order a finished model." : ") o pide un modelo hecho."), true);
    return false;
  }
  setStatus("");
  return true;
}

function showToast(message) {
  els.toast.hidden = false;
  els.toast.textContent = message;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => { els.toast.hidden = true; }, 2400);
}

async function maybeSendEndpoint(channel) {
  if (!siteConfig.formEndpoint) return;
  const response = await fetch(siteConfig.formEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channel, ...formValues(), resumen: orderSummaryText() }),
  });
  if (!response.ok) throw new Error(t("No se pudo enviar el formulario."));
}

async function sendWhatsApp() {
  if (!validateForm()) return;
  try { await maybeSendEndpoint("whatsapp"); } catch (e) { setStatus(e.message, true); return; }
  window.open("https://wa.me/" + siteConfig.whatsappNumber + "?text=" + encodeURIComponent(orderSummaryText()), "_blank", "noopener");
  setStatus(t("Se abrió WhatsApp con el resumen del pedido."));
}

async function sendEmail() {
  if (!validateForm()) return;
  try { await maybeSendEndpoint("email"); } catch (e) { setStatus(e.message, true); return; }
  window.location.href = "mailto:" + siteConfig.contactEmail + "?subject=" + encodeURIComponent(t("Pedido") + " " + siteConfig.brandName) + "&body=" + encodeURIComponent(orderSummaryText());
  setStatus(t("Se abrió el correo con el resumen del pedido."));
}

async function copySummary() {
  const text = orderSummaryText();
  try { await navigator.clipboard.writeText(text); } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  showToast(t("Resumen copiado"));
  setStatus(t("Resumen copiado al portapapeles."));
}

function bind() {
  els.steps.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-step]");
    if (!button) return;
    state.step = Number(button.dataset.step);
    render();
  });
  els.prev.addEventListener("click", () => { state.step = Math.max(1, state.step - 1); render(); });
  els.next.addEventListener("click", () => {
    if (state.step < LAST) { state.step += 1; render(); return; }
    if (isModelOrder()) { $("#pedido").scrollIntoView({ behavior: "smooth" }); return; }
    requestCustom();
  });
  els.summaryOrder.addEventListener("click", () => (isModelOrder() ? $("#pedido").scrollIntoView({ behavior: "smooth" }) : requestCustom()));
  els.summaryReset.addEventListener("click", resetConfig);
  $("#send-whatsapp").addEventListener("click", sendWhatsApp);
  $("#send-email").addEventListener("click", sendEmail);
  $("#copy-summary").addEventListener("click", copySummary);
  $("#lightbox-order").addEventListener("click", () => requestModel(catalog.models[state.lightboxIndex]));
  $("#lightbox-prev").addEventListener("click", () => moveLightbox(-1));
  $("#lightbox-next").addEventListener("click", () => moveLightbox(1));
  els.lightbox.querySelectorAll("[data-close-lightbox]").forEach((node) => node.addEventListener("click", closeLightbox));
  document.addEventListener("keydown", (event) => {
    if (els.lightbox.hidden) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowRight") moveLightbox(1);
    if (event.key === "ArrowLeft") moveLightbox(-1);
  });
  ["input", "change"].forEach((ev) => els.form.addEventListener(ev, () => { els.preview.textContent = orderSummaryText(); }));
  els.mobileToggle.addEventListener("click", () => els.summaryCard.classList.toggle("is-open"));
}

async function loadBezelGeometry() {
  try {
    const res = await fetch("./media-layers/bezels/bezel_geom.json");
    if (res.ok) bezelGeom = await res.json();
  } catch { bezelGeom = {}; }
  renderViewer();
  if (state.step === LAST) renderOptions();
}

async function loadGeometry() {
  try {
    const res = await fetch("./media-layers/geometry.json");
    if (res.ok) geometry = await res.json();
  } catch { geometry = {}; }
  renderViewer();
}

function applyLang() {
  document.documentElement.lang = getLang();
  renderModels();
  render();
  if (!els.lightbox.hidden) openLightbox(state.lightboxIndex);
  translateDom();
}
document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
  setLang(b.dataset.lang);
  applyLang();
}));

applyContactLinks();
renderModels();
setLang(getLang());
bind();
render();
translateDom();
loadGeometry();
loadBezelGeometry();
