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
  bezelId: null,
  handCategory: catalog.handCategories[0].id,
  mode: null,
  setId: null,
  caseId: null,
  braceletId: null,
  braceletCategory: "jubilee",
  dialId: null,
  handId: null,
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
  viewerPanel: $("#viewer-panel"), viewerToggle: $("#viewer-toggle"),
};
let mobileViewerCollapsed = false;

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

/* ===== Estudio fotográfico unificado (1000x1000, centro 500,500, esfera r=248, bisel r=330) ===== */
const KF_C = 0.5, KF_RD = 0.248, KF_RB = 0.330;
const STUDIO_BASE = "./media-layers/studio/";

function studioCaseAsset(item) {
  const id = (item && item.id) || "";
  const n = ((item && item.name) || "").toLowerCase();
  if (/coj|cuadrad/.test(n)) {
    const isPvd = /pvd|negr/.test(n);
    return {
      src: STUDIO_BASE + "case-cushion.png",
      filter: isPvd ? "brightness(0.30) contrast(1.32)" : "",
      isCushion: true,
    };
  }
  if (/pvd/.test(n)) return { src: STUDIO_BASE + "case-pvd.png", filter: "", isCushion: false };
  if (/oro rosa/.test(n)) return { src: STUDIO_BASE + "case-gold.png", filter: "hue-rotate(-20deg) saturate(0.84) brightness(0.96)", isCushion: false };
  if (/\boro\b/.test(n)) return { src: STUDIO_BASE + "case-gold.png", filter: "", isCushion: false };
  if (/bronce/.test(n)) return { src: STUDIO_BASE + "case-gold.png", filter: "hue-rotate(-14deg) saturate(0.78) brightness(0.80)", isCushion: false };
  if (/titanio/.test(n)) return { src: STUDIO_BASE + "case-steel.png", filter: "brightness(0.86) contrast(1.06) sepia(0.08)", isCushion: false };
  return { src: STUDIO_BASE + "case-steel.png", filter: "", isCushion: false };
}

function studioStockBezelId(item) {
  if (!item) return null;
  const n = (item.name || "").toLowerCase();
  // Cajas sin bisel giratorio (cojín, cuadrada, lisa pulida)
  if (/coj|cuadrad|pulida/.test(n)) return null;
  if (/pepsi/.test(n)) return "BISEL-02";
  if (/coke/.test(n)) return "BISEL-03";
  if (/batman/.test(n)) return "BISEL-01";
  if (/sprite|negro y verde/.test(n)) return "BISEL-23";
  if (/gmt verde|bisel verde/.test(n)) return "BISEL-19";
  if (/amarillo|lima/.test(n)) return "BISEL-06";
  if (/naranja/.test(n)) return "BISEL-60";
  if (/rojo/.test(n)) return "BISEL-60";
  if (/gris/.test(n)) return "BISEL-27";
  if (/blanco/.test(n)) return "BISEL-28";
  if (/bisel azul/.test(n)) return "BISEL-15";
  if (/madera/.test(n)) return "BISEL-13";
  if (/submariner negro|bisel negro|pvd negro/.test(n)) return "BISEL-08";
  return "BISEL-05";
}

function studioStrapAsset(bracelet, base) {
  // Si es conjunto del paso 1, derivamos correa exacta del conjunto
  if (state.mode === "set" && base) {
    const n = (base.name || "").toLowerCase();
    if (base.category === "caucho") {
      if (/rojo/.test(n)) return { src: STUDIO_BASE + "strap-rubber-black.png", filter: "sepia(1) hue-rotate(-52deg) saturate(7.5) brightness(0.86) contrast(1.08)" };
      if (/azul/.test(n)) return { src: STUDIO_BASE + "strap-rubber-black.png", filter: "sepia(0.85) hue-rotate(185deg) saturate(2.5) brightness(0.95)" };
      if (/blanco/.test(n)) return { src: STUDIO_BASE + "strap-rubber-black.png", filter: "invert(0.88) brightness(1.08) contrast(0.94)" };
      return { src: STUDIO_BASE + "strap-rubber-black.png", filter: "" };
    }
    if (/pvd/.test(n)) return { src: STUDIO_BASE + "strap-jubilee-steel.png", filter: "brightness(0.26) contrast(1.26)" };
    if (/bicolor/.test(n)) return { src: STUDIO_BASE + "strap-jubilee-bicolor.png", filter: "" };
    if (/\boro\b/.test(n)) return { src: STUDIO_BASE + "strap-jubilee-gold.png", filter: "" };
    return { src: STUDIO_BASE + "strap-jubilee-steel.png", filter: "" };
  }
  if (!bracelet) return null;
  const n = (bracelet.name || "").toLowerCase();
  const cat = braceletKind(bracelet);
  if (cat === "caucho") {
    return { src: STUDIO_BASE + "strap-rubber-black.png", filter: "" };
  }
  if (cat === "cuero") {
    if (/negr/.test(n)) return { src: STUDIO_BASE + "strap-leather-brown.png", filter: "saturate(0.08) brightness(0.36) contrast(1.28)" };
    if (/gris/.test(n)) return { src: STUDIO_BASE + "strap-leather-brown.png", filter: "saturate(0.06) brightness(0.88) contrast(1.06)" };
    if (/oliva|verde/.test(n)) return { src: STUDIO_BASE + "strap-leather-brown.png", filter: "hue-rotate(58deg) saturate(0.75) brightness(0.76)" };
    if (/azul/.test(n)) return { src: STUDIO_BASE + "strap-leather-brown.png", filter: "hue-rotate(192deg) saturate(1.22) brightness(0.66)" };
    if (/oscuro|chocolate/.test(n)) return { src: STUDIO_BASE + "strap-leather-brown.png", filter: "brightness(0.60) contrast(1.12) saturate(0.92)" };
    if (/claro/.test(n)) return { src: STUDIO_BASE + "strap-leather-brown.png", filter: "brightness(1.14) saturate(0.92)" };
    return { src: STUDIO_BASE + "strap-leather-brown.png", filter: "" };
  }
  // Metálicos (Jubilee y Oyster)
  const isOyster = /oyster/.test(n);
  if (/negr|pvd/.test(n)) {
    return { src: STUDIO_BASE + (isOyster ? "strap-oyster-steel.png" : "strap-jubilee-steel.png"), filter: "brightness(0.26) contrast(1.26)" };
  }
  if (/bicolor/.test(n) && /oro rosa/.test(n)) {
    return { src: STUDIO_BASE + (isOyster ? "strap-oyster-steel.png" : "strap-jubilee-bicolor.png"), filter: isOyster ? "sepia(0.34) hue-rotate(-18deg) saturate(1.25)" : "hue-rotate(-18deg) saturate(0.94)" };
  }
  if (/bicolor/.test(n)) {
    return { src: STUDIO_BASE + (isOyster ? "strap-oyster-steel.png" : "strap-jubilee-bicolor.png"), filter: isOyster ? "sepia(0.36) saturate(1.45) brightness(1.02)" : "" };
  }
  if (/oro rosa/.test(n)) {
    return { src: STUDIO_BASE + "strap-jubilee-gold.png", filter: "hue-rotate(-22deg) saturate(0.84) brightness(0.96)" };
  }
  if (/dorad|\boro\b/.test(n)) {
    return { src: STUDIO_BASE + "strap-jubilee-gold.png", filter: "" };
  }
  return { src: STUDIO_BASE + (isOyster ? "strap-oyster-steel.png" : "strap-jubilee-steel.png"), filter: "" };
}

function dialShadeSvg(dcx, dcy, drx, dry) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1 1");
  svg.setAttribute("class", "viewer-layer layer-shade");
  svg.setAttribute("aria-hidden", "true");
  const uid = "ds" + Math.random().toString(36).slice(2, 8);
  svg.innerHTML =
    '<defs><radialGradient id="' + uid + '" cx="50%" cy="50%" r="50%">'
    + '<stop offset="80%" stop-color="#000" stop-opacity="0"/>'
    + '<stop offset="96%" stop-color="#000" stop-opacity="0.28"/>'
    + '<stop offset="100%" stop-color="#000" stop-opacity="0.58"/>'
    + '</radialGradient></defs>'
    + '<ellipse cx="' + dcx + '" cy="' + dcy + '" rx="' + drx + '" ry="' + dry + '" fill="url(#' + uid + ')"/>';
  return svg;
}

function studioChamberSvg() {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1 1");
  svg.setAttribute("class", "viewer-layer layer-chamber");
  svg.setAttribute("aria-hidden", "true");
  const uid = "ch" + Math.random().toString(36).slice(2, 8);
  svg.innerHTML =
    '<defs><radialGradient id="' + uid + '" cx="44%" cy="38%" r="60%">'
    + '<stop offset="0%" stop-color="#282c34"/>'
    + '<stop offset="68%" stop-color="#14171c"/>'
    + '<stop offset="100%" stop-color="#08090c"/>'
    + '</radialGradient></defs>'
    + '<circle cx="0.5" cy="0.5" r="0.252" fill="url(#' + uid + ')"/>'
    + '<circle cx="0.5" cy="0.5" r="0.246" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="0.004"/>';
  return svg;
}

function kfCrystalSvg() {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1 1");
  svg.setAttribute("class", "viewer-layer layer-crystal");
  svg.setAttribute("aria-hidden", "true");
  const uid = "cr" + Math.random().toString(36).slice(2, 8);
  svg.innerHTML =
    '<defs><linearGradient id="' + uid + '" x1="0.18" y1="0.14" x2="0.82" y2="0.86">'
    + '<stop offset="0%" stop-color="#fff" stop-opacity="0.15"/>'
    + '<stop offset="36%" stop-color="#fff" stop-opacity="0.03"/>'
    + '<stop offset="52%" stop-color="#fff" stop-opacity="0"/>'
    + '<stop offset="100%" stop-color="#000" stop-opacity="0.08"/>'
    + '</linearGradient></defs>'
    + '<circle cx="0.5" cy="0.5" r="0.247" fill="url(#' + uid + ')"/>';
  return svg;
}

let bezelGeom = {};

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
  const bracelet = selectedBracelet();
  if (!base && !dial && !bracelet && !bezel && !hands) {
    viewer.innerHTML = '<p class="viewer-empty">' + t("Elige las piezas y aquí verás tu reloj montado.") + "</p>";
    return t("Vista previa del montaje");
  }

  const addLayer = (item, cls, src, filter) => {
    const img = document.createElement("img");
    img.src = src || layerSrc(item);
    img.alt = "";
    img.className = "viewer-layer " + cls;
    if (filter) img.style.filter = filter;
    if (item && item.image) {
      img.onerror = () => { img.onerror = null; img.src = item.image; };
    }
    viewer.append(img);
    return img;
  };

  // z0 correa / brazalete fotorrealista de estudio
  const strapAsset = studioStrapAsset(bracelet, base);
  if (strapAsset) {
    const img = addLayer(null, "layer-strap", strapAsset.src, strapAsset.filter);
    kfSet(img);
  }

  // z1.5 interior oscuro de relojería cuando aún no hay esfera elegida
  if (base && !dial) {
    const ch = studioChamberSvg();
    kfSet(ch);
    viewer.append(ch);
  }

  // z2 esfera real del catálogo con sombra interior de cristal
  if (dial) {
    const img = addLayer(dial, "layer-dial");
    const dg = geometry[dial.id] || { cx: 0.5, cy: 0.5, rx: 0.43, ry: 0.43 };
    const dcx = dg.cx, dcy = dg.cy;
    const drx = dg.rx || dg.r || 0.43, dry = dg.ry || dg.r || 0.43;
    const targetR = base ? KF_RD : 0.34;
    affineLayer(img, KF_C, KF_C, dcx, dcy, targetR / drx, targetR / dry, 0, 0);
    img.style.clipPath = "circle(" + (Math.max(drx, dry) * 100 + 0.3) + "% at " + dcx * 100 + "% " + dcy * 100 + "%)";
    const shade = dialShadeSvg(dcx, dcy, drx, dry);
    viewer.append(shade);
    affineLayer(shade, KF_C, KF_C, dcx, dcy, targetR / drx, targetR / dry, 0, 0);
  }

  // z1 caja fotorrealista de estudio (va sobre el borde del hueco de la esfera para encaje limpio)
  const caseAsset = base ? studioCaseAsset(base) : null;
  if (caseAsset) {
    const img = addLayer(null, "layer-case-studio", caseAsset.src, caseAsset.filter);
    kfSet(img);
  }

  // z3 bisel PNG real (el elegido en paso 3, o el bisel real de serie del conjunto/caja)
  const activeBezelId = bezel ? bezel.id : (base ? studioStockBezelId(base) : null);
  if (activeBezelId && (base || bezel)) {
    const bg = bezelGeom[activeBezelId] || { ro: 0.95 };
    const bo = (bg.ro || 0.95) / 2;
    const img = addLayer(bezel || null, "layer-bezel", "./media-layers/bezels/" + activeBezelId + ".png");
    affineLayer(img, KF_C, KF_C, 0.5, 0.5, KF_RB / bo, KF_RB / bo, 0, 0);
  }

  // z4 agujas 10:10 con sombra sutil
  if (hands && (dial || base)) {
    const svg = mountedHandsSvg(hands, KF_C, KF_C, base ? KF_RD : 0.34);
    kfSet(svg);
    viewer.append(svg);
  }

  // z5 reflejo sutil de cristal de zafiro
  if (dial || base) {
    const cr = kfCrystalSvg();
    kfSet(cr);
    viewer.append(cr);
  }

  const parts = [base && base.id, state.mode === "separate" && bracelet && bracelet.id, bezel && bezel.id, dial && dial.id, hands && hands.id].filter(Boolean);
  return parts.length ? (getLang() === "en" ? "Assembly: " : "Montaje: ") + parts.join(" + ") : t("Vista previa del montaje");
}

function updateMobileViewerState() {
  const panel = els.viewerPanel;
  if (!panel) return;
  const hasPiece = isModelOrder() || Boolean(baseCase() || selectedDial() || selectedBezel() || selectedHands() || (state.mode === "separate" && selectedBracelet()));
  panel.classList.toggle("is-empty", !hasPiece);
  panel.classList.toggle("is-collapsed", hasPiece && mobileViewerCollapsed);
  if (els.viewerToggle) {
    els.viewerToggle.textContent = mobileViewerCollapsed ? t("Ver reloj") : t("Ocultar");
    els.viewerToggle.setAttribute("aria-expanded", mobileViewerCollapsed ? "false" : "true");
  }
}

function renderViewer() {
  updateMobileViewerState();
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
    step: 1,
    setId: null,
    caseId: null,
    braceletId: null,
    dialId: null,
    handId: null,
    modelId: null,
    orderKind: "custom",
    mode: null,
    bezelId: null,
    setCategory: "jubilee",
    braceletCategory: "jubilee",
    bezelCategory: catalog.bezelCategories[0].id,
    dialCategory: catalog.dialCategories[0].id,
    handCategory: catalog.handCategories[0].id,
  });
  mobileViewerCollapsed = false;
  setStatus("");
  render();
  showToast(t("Configuración reiniciada"));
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
  if (els.viewerToggle) els.viewerToggle.addEventListener("click", () => { mobileViewerCollapsed = !mobileViewerCollapsed; updateMobileViewerState(); });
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
