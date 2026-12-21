import { catalog } from "./catalog.js";
import { siteConfig } from "./config.js";

const state = {
  step: 1,
  caseCategory: catalog.caseCategories[0].id,
  dialCategory: catalog.dialCategories[0].id,
  handCategory: catalog.handCategories[0].id,
  caseId: null,
  dialId: null,
  handId: null,
  modelId: null,
  orderKind: "custom",
  lightboxIndex: 0,
};

const els = {
  steps: document.querySelector("#steps"),
  tabs: document.querySelector("#category-tabs"),
  grid: document.querySelector("#option-grid"),
  summaryStep: document.querySelector("#summary-step"),
  prev: document.querySelector("#prev-step"),
  next: document.querySelector("#next-step"),
  summaryLines: document.querySelector("#summary-lines"),
  summaryPrice: document.querySelector("#summary-price"),
  summaryOrder: document.querySelector("#summary-order"),
  summaryReset: document.querySelector("#summary-reset"),
  summaryCard: document.querySelector("#summary-card"),
  modelGrid: document.querySelector("#model-grid"),
  form: document.querySelector("#order-form"),
  name: document.querySelector("#field-name"),
  email: document.querySelector("#field-email"),
  phone: document.querySelector("#field-phone"),
  notes: document.querySelector("#field-notes"),
  status: document.querySelector("#form-status"),
  preview: document.querySelector("#order-preview"),
  lightbox: document.querySelector("#lightbox"),
  lightboxImage: document.querySelector("#lightbox-image"),
  lightboxTitle: document.querySelector("#lightbox-title"),
  lightboxCode: document.querySelector("#lightbox-code"),
  lightboxBlurb: document.querySelector("#lightbox-blurb"),
  toast: document.querySelector("#toast"),
  mobileToggle: document.querySelector("#mobile-summary-toggle"),
  mobileLabel: document.querySelector("#mobile-summary-label"),
};

function byId(list, id) {
  return list.find((item) => item.id === id) || null;
}

function selectedCase() {
  return byId(catalog.cases, state.caseId);
}
function selectedDial() {
  return byId(catalog.dials, state.dialId);
}
function selectedHands() {
  return byId(catalog.hands, state.handId);
}
function selectedModel() {
  return byId(catalog.models, state.modelId);
}

function applyContactLinks() {
  const phone = siteConfig.phoneDisplay;
  const wa = `https://wa.me/${siteConfig.whatsappNumber}`;
  const tel = `tel:+${siteConfig.whatsappNumber}`;
  const mail = `mailto:${siteConfig.contactEmail}`;

  document.querySelector("#header-phone").href = tel;
  document.querySelector("#header-phone").textContent = phone;
  document.querySelector("#contact-whatsapp").href = wa;
  document.querySelector("#contact-whatsapp").textContent = `WhatsApp · ${phone}`;
  document.querySelector("#contact-phone").href = tel;
  document.querySelector("#contact-phone").textContent = phone;
  document.querySelector("#contact-email").href = mail;
  document.querySelector("#contact-email").textContent = siteConfig.contactEmail;
  document.querySelector("#footer-phone").href = tel;
  document.querySelector("#footer-phone").textContent = phone;
  document.querySelector("#footer-email").href = mail;
  document.querySelector("#footer-email").textContent = siteConfig.contactEmail;
  document.querySelector("#summary-price").textContent = siteConfig.priceLabel;
  document.querySelectorAll(".price, .hero-price").forEach((node) => {
    node.textContent = siteConfig.priceLabel;
  });
}

function currentCategories() {
  if (state.step === 1) return catalog.caseCategories;
  if (state.step === 2) return catalog.dialCategories;
  return catalog.handCategories;
}

function currentCategoryId() {
  if (state.step === 1) return state.caseCategory;
  if (state.step === 2) return state.dialCategory;
  return state.handCategory;
}

function setCategory(id) {
  if (state.step === 1) state.caseCategory = id;
  if (state.step === 2) state.dialCategory = id;
  if (state.step === 3) state.handCategory = id;
}

function currentItems() {
  const category = currentCategoryId();
  if (state.step === 1) return catalog.cases.filter((item) => item.category === category);
  if (state.step === 2) return catalog.dials.filter((item) => item.category === category);
  return catalog.hands.filter((item) => item.category === category);
}

function currentSelectionId() {
  if (state.step === 1) return state.caseId;
  if (state.step === 2) return state.dialId;
  return state.handId;
}

function selectItem(id) {
  if (state.step === 1) state.caseId = id;
  if (state.step === 2) state.dialId = id;
  if (state.step === 3) state.handId = id;
  state.orderKind = "custom";
  state.modelId = null;
  render();
}

function stepReady() {
  if (state.step === 1) return Boolean(state.caseId);
  if (state.step === 2) return Boolean(state.dialId);
  if (state.step === 3) return Boolean(state.handId);
  return true;
}

function renderSteps() {
  els.steps.querySelectorAll("button").forEach((button) => {
    const step = Number(button.dataset.step);
    button.classList.toggle("is-active", step === state.step);
  });
}

function renderTabs() {
  els.tabs.innerHTML = "";
  if (state.step === 4) {
    els.tabs.hidden = true;
    return;
  }
  els.tabs.hidden = false;
  currentCategories().forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = category.label;
    button.classList.toggle("is-active", category.id === currentCategoryId());
    button.addEventListener("click", () => {
      setCategory(category.id);
      render();
    });
    els.tabs.append(button);
  });
}

function renderOptions() {
  els.grid.innerHTML = "";
  if (state.step === 4) {
    els.grid.hidden = true;
    els.summaryStep.hidden = false;
    els.summaryStep.innerHTML = "";
    const title = document.createElement("h3");
    title.textContent = "Revisa tu configuración";
    els.summaryStep.append(title);
    els.summaryStep.append(buildSummaryFragment());
    const price = document.createElement("p");
    price.className = "price";
    price.textContent = siteConfig.priceLabel;
    els.summaryStep.append(price);
    return;
  }
  els.grid.hidden = false;
  els.summaryStep.hidden = true;
  const selected = currentSelectionId();
  currentItems().forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option";
    button.classList.toggle("is-selected", item.id === selected);
    button.innerHTML = `<img src="${item.image}" alt="${item.name}" /><span>${item.name}</span><small>${item.id}</small>`;
    button.addEventListener("click", () => selectItem(item.id));
    els.grid.append(button);
  });
}

function line(label, item) {
  const row = document.createElement("div");
  row.className = "summary-line";
  if (!item) {
    row.innerHTML = `<div></div><div><strong>${label}</strong><small>Sin elegir</small></div>`;
    return row;
  }
  row.innerHTML = `<img src="${item.image}" alt="" /><div><strong>${item.name}</strong><small>${label} · ${item.id}</small></div>`;
  return row;
}

function buildSummaryFragment() {
  const wrap = document.createElement("div");
  if (state.orderKind === "model" && selectedModel()) {
    wrap.append(line("Modelo", selectedModel()));
    return wrap;
  }
  wrap.append(line("Caja", selectedCase()));
  wrap.append(line("Esfera", selectedDial()));
  wrap.append(line("Agujas", selectedHands()));
  return wrap;
}

function renderSummary() {
  els.summaryLines.innerHTML = "";
  els.summaryLines.append(buildSummaryFragment());
  els.summaryPrice.textContent = siteConfig.priceLabel;
  const chosen = [state.caseId, state.dialId, state.handId].filter(Boolean).length;
  if (state.orderKind === "model" && selectedModel()) {
    els.mobileLabel.textContent = selectedModel().id;
  } else if (chosen === 0) {
    els.mobileLabel.textContent = "Sin selección";
  } else {
    els.mobileLabel.textContent = `${chosen} de 3 piezas`;
  }
  els.preview.textContent = orderSummaryText();
}

function renderNav() {
  els.prev.disabled = state.step === 1;
  if (state.step === 4) {
    els.next.textContent = "Ir al pedido";
    els.next.disabled = false;
  } else {
    els.next.textContent = "Siguiente";
    els.next.disabled = !stepReady();
  }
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
    const card = document.createElement("button");
    card.type = "button";
    card.className = "model-card";
    card.innerHTML = `<img src="${model.image}" alt="${model.name}" /><strong>${model.name}</strong><small>${model.id}</small><p>${model.blurb}</p>`;
    card.addEventListener("click", () => openLightbox(index));
    els.modelGrid.append(card);
  });
}

function openLightbox(index) {
  state.lightboxIndex = index;
  const model = catalog.models[index];
  els.lightbox.hidden = false;
  els.lightboxImage.src = model.image;
  els.lightboxImage.alt = model.name;
  els.lightboxTitle.textContent = model.name;
  els.lightboxCode.textContent = model.id;
  els.lightboxBlurb.textContent = model.blurb;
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
  document.querySelector("#pedido").scrollIntoView({ behavior: "smooth" });
  els.name.focus();
}

function requestCustom() {
  if (!state.caseId || !state.dialId || !state.handId) {
    state.step = !state.caseId ? 1 : !state.dialId ? 2 : 3;
    render();
    document.querySelector("#configurador").scrollIntoView({ behavior: "smooth" });
    showToast("Elige caja, esfera y agujas antes de pedir.");
    return;
  }
  state.orderKind = "custom";
  state.modelId = null;
  render();
  document.querySelector("#pedido").scrollIntoView({ behavior: "smooth" });
}

function resetConfig() {
  state.step = 1;
  state.caseId = null;
  state.dialId = null;
  state.handId = null;
  state.modelId = null;
  state.orderKind = "custom";
  state.caseCategory = catalog.caseCategories[0].id;
  state.dialCategory = catalog.dialCategories[0].id;
  state.handCategory = catalog.handCategories[0].id;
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

function orderSummaryText() {
  const values = formValues();
  const lines = [
    `Pedido ${siteConfig.brandName}`,
    "",
  ];
  if (state.orderKind === "model" && selectedModel()) {
    const model = selectedModel();
    lines.push(`Modelo: ${model.name} (${model.id})`);
    lines.push(model.blurb);
  } else {
    const caja = selectedCase();
    const esfera = selectedDial();
    const agujas = selectedHands();
    lines.push(`Caja: ${caja ? `${caja.name} (${caja.id})` : "Sin elegir"}`);
    lines.push(`Esfera: ${esfera ? `${esfera.name} (${esfera.id})` : "Sin elegir"}`);
    lines.push(`Agujas: ${agujas ? `${agujas.name} (${agujas.id})` : "Sin elegir"}`);
  }
  lines.push(siteConfig.priceLabel);
  lines.push("");
  if (values.nombre) lines.push(`Nombre: ${values.nombre}`);
  if (values.email) lines.push(`Email: ${values.email}`);
  if (values.telefono) lines.push(`Teléfono: ${values.telefono}`);
  if (values.notas) lines.push(`Notas: ${values.notas}`);
  return lines.join("\n");
}

function validateForm() {
  const values = formValues();
  if (!values.nombre) {
    setStatus("Escribe tu nombre.", true);
    els.name.focus();
    return false;
  }
  if (!values.email && !values.telefono) {
    setStatus("Indica un email o un teléfono.", true);
    return false;
  }
  if (state.orderKind === "model" && !selectedModel()) {
    setStatus("Elige un modelo o completa el configurador.", true);
    return false;
  }
  if (state.orderKind !== "model" && (!state.caseId || !state.dialId || !state.handId)) {
    setStatus("Completa caja, esfera y agujas, o pide un modelo hecho.", true);
    return false;
  }
  setStatus("");
  return true;
}

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("is-error", isError);
}

function showToast(message) {
  els.toast.hidden = false;
  els.toast.textContent = message;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    els.toast.hidden = true;
  }, 2400);
}

async function maybeSendEndpoint(channel) {
  if (!siteConfig.formEndpoint) return;
  const payload = {
    channel,
    ...formValues(),
    resumen: orderSummaryText(),
  };
  const response = await fetch(siteConfig.formEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error("No se pudo enviar el formulario.");
}

async function sendWhatsApp() {
  if (!validateForm()) return;
  try {
    await maybeSendEndpoint("whatsapp");
  } catch (error) {
    setStatus(error.message, true);
    return;
  }
  const url = `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(orderSummaryText())}`;
  window.open(url, "_blank", "noopener");
  setStatus("Se abrió WhatsApp con el resumen del pedido.");
}

async function sendEmail() {
  if (!validateForm()) return;
  try {
    await maybeSendEndpoint("email");
  } catch (error) {
    setStatus(error.message, true);
    return;
  }
  const subject = encodeURIComponent(`Pedido ${siteConfig.brandName}`);
  const body = encodeURIComponent(orderSummaryText());
  window.location.href = `mailto:${siteConfig.contactEmail}?subject=${subject}&body=${body}`;
  setStatus("Se abrió el correo con el resumen del pedido.");
}

async function copySummary() {
  const text = orderSummaryText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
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
    const step = Number(button.dataset.step);
    if (step > 1 && !state.caseId) return;
    if (step > 2 && !state.dialId) return;
    if (step > 3 && !state.handId) return;
    state.step = step;
    render();
  });
  els.prev.addEventListener("click", () => {
    state.step = Math.max(1, state.step - 1);
    render();
  });
  els.next.addEventListener("click", () => {
    if (state.step < 4) {
      if (!stepReady()) return;
      state.step += 1;
      render();
      return;
    }
    requestCustom();
  });
  els.summaryOrder.addEventListener("click", requestCustom);
  els.summaryReset.addEventListener("click", resetConfig);
  document.querySelector("#send-whatsapp").addEventListener("click", sendWhatsApp);
  document.querySelector("#send-email").addEventListener("click", sendEmail);
  document.querySelector("#copy-summary").addEventListener("click", copySummary);
  document.querySelector("#lightbox-order").addEventListener("click", () => {
    requestModel(catalog.models[state.lightboxIndex]);
  });
  document.querySelector("#lightbox-prev").addEventListener("click", () => moveLightbox(-1));
  document.querySelector("#lightbox-next").addEventListener("click", () => moveLightbox(1));
  els.lightbox.querySelectorAll("[data-close-lightbox]").forEach((node) => {
    node.addEventListener("click", closeLightbox);
  });
  document.addEventListener("keydown", (event) => {
    if (els.lightbox.hidden) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowRight") moveLightbox(1);
    if (event.key === "ArrowLeft") moveLightbox(-1);
  });
  ["input", "change"].forEach((eventName) => {
    els.form.addEventListener(eventName, () => {
      els.preview.textContent = orderSummaryText();
    });
  });
  els.mobileToggle.addEventListener("click", () => {
    els.summaryCard.classList.toggle("is-open");
  });
}

applyContactLinks();
renderModels();
bind();
render();
