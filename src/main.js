import { catalog } from "./catalog.js";
import { siteConfig, movementForDial, movementForModel, formatPrice } from "./config.js";

const LAST = 7;
const BRACELETS = [
  { id: "jubilee", name: "Brazalete Jubilee", note: "Acero, eslabones Jubilee" },
  { id: "caucho", name: "Correa de caucho", note: "Caucho deportivo" },
  { id: "cuero", name: "Correa de cuero", note: "Piel" },
];

const state = {
  step: 1,
  setCategory: "jubilee",
  dialCategory: catalog.dialCategories[0].id,
  handCategory: catalog.handCategories[0].id,
  mode: null, // "set" = conjunto caja+brazalete · "separate" = caja sola + brazalete
  setId: null,
  caseId: null,
  braceletId: null,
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
};

let geometry = {};

const byId = (list, id) => list.find((item) => item.id === id) || null;
const selectedSet = () => (state.mode === "set" ? byId(catalog.cases, state.setId) : null);
const selectedCase = () => (state.mode === "separate" ? byId(catalog.cases, state.caseId) : null);
const baseCase = () => selectedSet() || selectedCase();
const selectedBracelet = () => {
  if (state.mode === "set") {
    const s = selectedSet();
    return s ? BRACELETS.find((b) => b.id === s.category) || null : null;
  }
  if (state.mode === "separate") return byId(BRACELETS, state.braceletId);
  return null;
};
const selectedDial = () => byId(catalog.dials, state.dialId);
const selectedHands = () => byId(catalog.hands, state.handId);
const selectedModel = () => byId(catalog.models, state.modelId);
const isModelOrder = () => state.orderKind === "model" && Boolean(selectedModel());
const layerSrc = (item) => item.image.replace("./media/", "./media-layers/").replace(/\.webp$/, ".png");

function currentMovement() {
  if (isModelOrder()) return movementForModel(selectedModel());
  return movementForDial(selectedDial());
}
const priceText = () => {
  const m = currentMovement();
  return m ? formatPrice(m.price) : "Desde 200 €";
};
const calibreText = () => {
  const m = currentMovement();
  if (!m) return "Calibre según esfera · NH35 200 € · NH36 250 € · NH38 Nautilus 250 €";
  return "Calibre Seiko " + m.calibre + " (" + m.detail + ")";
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
  return missing.join(", ");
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
function placeLayer(img, cx, cy, size) {
  img.style.width = size * 100 + "%";
  img.style.height = size * 100 + "%";
  img.style.left = (cx - size / 2) * 100 + "%";
  img.style.top = (cy - size / 2) * 100 + "%";
}

function renderViewer() {
  const viewer = els.viewer;
  viewer.innerHTML = "";
  els.viewerHands.hidden = true;
  if (isModelOrder()) {
    const model = selectedModel();
    const img = document.createElement("img");
    img.src = model.image;
    img.alt = model.name;
    img.className = "viewer-model";
    viewer.append(img);
    els.viewerHint.textContent = model.name + " · " + model.id;
    return;
  }
  const base = baseCase();
  const dial = selectedDial();
  const hands = selectedHands();
  if (!base && !dial) {
    viewer.innerHTML = '<p class="viewer-empty">Elige las piezas y aquí verás tu reloj montado.</p>';
  } else {
    const addLayer = (item, cls) => {
      const img = document.createElement("img");
      img.src = layerSrc(item);
      img.alt = "";
      img.className = "viewer-layer " + cls;
      img.onerror = () => { img.onerror = null; img.src = item.image; };
      viewer.append(img);
      return img;
    };
    if (base) {
      const img = addLayer(base, "layer-case");
      img.style.inset = "0";
      img.style.width = "100%";
      img.style.height = "100%";
    }
    if (dial) {
      const g = base ? geometry[base.id] : null;
      const cx = g ? g.cx : 0.5;
      const cy = g ? g.cy : 0.5;
      const img = addLayer(dial, "layer-dial");
      const dg = geometry[dial.id] || { cx: 0.5, cy: 0.5, rx: 0.43, ry: 0.43 };
      const target = g ? g.r * 0.8 : 0.36;
      const size = target / Math.max(dg.rx, dg.ry);
      placeLayer(img, cx + (0.5 - dg.cx) * size, cy + (0.5 - dg.cy) * size, size);
    }
  }
  if (hands) {
    els.viewerHands.hidden = false;
    els.viewerHands.innerHTML = "";
    const img = document.createElement("img");
    img.src = hands.image;
    img.alt = hands.name;
    const txt = document.createElement("div");
    txt.innerHTML = "<strong>Agujas elegidas</strong><small></small>";
    txt.querySelector("small").textContent = hands.name + " · " + hands.id;
    els.viewerHands.append(img, txt);
  }
  const parts = [base && base.id, dial && dial.id, hands && hands.id].filter(Boolean);
  els.viewerHint.textContent = parts.length ? "Montaje: " + parts.join(" + ") : "Vista previa del montaje";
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
  button.textContent = label;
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
  name.textContent = item.name;
  const small = document.createElement("small");
  small.textContent = item.image ? item.id : item.note || "";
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
    note("Elige un conjunto de caja con brazalete (Jubilee o Caucho). Si prefieres combinar por separado, elige la caja en el paso 2 y el brazalete en el paso 4.");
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
      ? "Tienes elegido un conjunto de caja y brazalete (paso 1). Si eliges aquí una caja sola, pasarás a combinar caja + brazalete por separado."
      : "Elige la caja sola y después el brazalete en el paso 4 (Jubilee, Caucho o Cuero).");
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
      note("El bisel va montado en la caja. Elige primero un conjunto (paso 1) o una caja (paso 2) para ver su bisel.");
      return;
    }
    note("El bisel va incluido en la caja elegida: es el que ves en la imagen. Para cambiar de bisel, elige otra caja en el paso 1 o en el paso 2.");
    els.grid.append(optionButton(base, true, () => {}));
    return;
  }

  if (s === 4) {
    if (state.mode === "set" && selectedSet()) {
      const b = selectedBracelet();
      note("El brazalete va incluido en el conjunto elegido" + (b ? " (" + b.name + ")" : "") + ". Si quieres otro brazalete, elige una caja sola en el paso 2 y después el brazalete aquí.");
      const card = document.createElement("div");
      card.className = "included-card";
      const img = document.createElement("img");
      img.src = selectedSet().image;
      img.alt = "";
      const div = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = (b ? b.name : "Brazalete") + " incluido";
      const small = document.createElement("small");
      small.textContent = "Conjunto " + selectedSet().name + " · " + selectedSet().id;
      div.append(strong, small);
      card.append(img, div);
      els.grid.append(card);
      return;
    }
    note(state.caseId
      ? "Elige el brazalete o la correa para tu caja: Jubilee, Caucho o Cuero."
      : "Elige el brazalete o la correa (Jubilee, Caucho o Cuero). Si aún no has elegido caja, hazlo en el paso 1 (conjunto) o en el paso 2 (caja sola).");
    BRACELETS.forEach((b) => {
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
    note("Relojería automática Seiko NH. El precio se calcula según la esfera: NH35 (sin ventana o solo fecha) 200 € · NH36 (día y fecha) 250 € · NH38 Nautilus 250 €.");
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
  title.textContent = "Revisa tu configuración";
  els.summaryStep.append(title, buildSummaryFragment());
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
    miss.textContent = "Falta elegir: " + missingText() + ".";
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
    strong.textContent = item.name;
    small.textContent = label + (item.image ? " · " + item.id : "");
  } else {
    strong.textContent = label;
    small.textContent = fallback || "Sin elegir";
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
  wrap.append(line("Bisel", base ? { ...base, name: "Bisel de " + base.name } : null, "Incluido en la caja"));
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
    els.mobileLabel.textContent = chosen === 0 ? "Sin selección" : chosen + " de 3 · " + priceText();
  }
  els.preview.textContent = orderSummaryText();
  renderViewer();
}

function renderNav() {
  els.prev.disabled = state.step === 1;
  els.next.textContent = state.step === LAST ? "Ir al pedido" : "Siguiente";
}

function render() {
  renderSteps();
  renderTabs();
  renderOptions();
  renderSummary();
  renderNav();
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
    extra.textContent = "Seiko " + m.calibre + " · " + formatPrice(m.price);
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
  els.lightboxPrice.textContent = "Seiko " + m.calibre + " · " + formatPrice(m.price);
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
  showToast("Falta elegir: " + missingText() + ".");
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
    modelId: null, orderKind: "custom", mode: null,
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

const ref = (item) => (item ? item.name + " (" + item.id + ")" : "Sin elegir");

function orderSummaryText() {
  const v = formValues();
  const lines = ["Pedido " + siteConfig.brandName + " · Relojería automática", ""];
  if (isModelOrder()) {
    const model = selectedModel();
    lines.push("Modelo: " + model.name + " (" + model.id + ")");
    lines.push(model.blurb);
  } else {
    if (state.mode === "set") {
      const b = selectedBracelet();
      lines.push("Caja y brazalete (conjunto): " + ref(selectedSet()) + (b ? " · " + b.name : ""));
    } else {
      lines.push("Caja: " + ref(selectedCase()));
      const b = selectedBracelet();
      lines.push("Brazalete: " + (b ? b.name : "Sin elegir"));
    }
    const base = baseCase();
    lines.push("Bisel: " + (base ? "el de la caja " + base.id : "Sin elegir"));
    lines.push("Esfera: " + ref(selectedDial()));
    lines.push("Agujas: " + ref(selectedHands()));
  }
  const m = currentMovement();
  lines.push("Calibre: " + (m ? "Seiko " + m.calibre + " (" + m.detail + ")" : "según esfera"));
  lines.push("Precio: " + (m ? formatPrice(m.price) : "según esfera (desde 200 €)"));
  lines.push("Elaboración artesanal en 3 semanas");
  lines.push("");
  if (v.nombre) lines.push("Nombre: " + v.nombre);
  if (v.email) lines.push("Email: " + v.email);
  if (v.telefono) lines.push("Teléfono: " + v.telefono);
  if (v.notas) lines.push("Notas: " + v.notas);
  return lines.join("\n");
}

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("is-error", isError);
}

function validateForm() {
  const v = formValues();
  if (!v.nombre) {
    setStatus("Escribe tu nombre.", true);
    els.name.focus();
    return false;
  }
  if (!v.email && !v.telefono) {
    setStatus("Indica un email o un teléfono.", true);
    return false;
  }
  if (state.orderKind === "model" && !selectedModel()) {
    setStatus("Elige un modelo o completa el configurador.", true);
    return false;
  }
  if (state.orderKind !== "model" && !configComplete()) {
    setStatus("Completa tu configuración (falta: " + missingText() + ") o pide un modelo hecho.", true);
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
  if (!response.ok) throw new Error("No se pudo enviar el formulario.");
}

async function sendWhatsApp() {
  if (!validateForm()) return;
  try { await maybeSendEndpoint("whatsapp"); } catch (e) { setStatus(e.message, true); return; }
  window.open("https://wa.me/" + siteConfig.whatsappNumber + "?text=" + encodeURIComponent(orderSummaryText()), "_blank", "noopener");
  setStatus("Se abrió WhatsApp con el resumen del pedido.");
}

async function sendEmail() {
  if (!validateForm()) return;
  try { await maybeSendEndpoint("email"); } catch (e) { setStatus(e.message, true); return; }
  window.location.href = "mailto:" + siteConfig.contactEmail + "?subject=" + encodeURIComponent("Pedido " + siteConfig.brandName) + "&body=" + encodeURIComponent(orderSummaryText());
  setStatus("Se abrió el correo con el resumen del pedido.");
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
  showToast("Resumen copiado");
  setStatus("Resumen copiado al portapapeles.");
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

async function loadGeometry() {
  try {
    const res = await fetch("./media-layers/geometry.json");
    if (res.ok) geometry = await res.json();
  } catch { geometry = {}; }
  renderViewer();
}

applyContactLinks();
renderModels();
bind();
render();
loadGeometry();
