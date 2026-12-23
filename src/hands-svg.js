/* Agujas montadas a las 10:10 dibujadas en SVG (ligero, sin segmentación). */
const METAL = {
  plata: ["#f4f5f7", "#b9bec6", "#7d838c"],
  oro: ["#f6e3a1", "#d4af52", "#9a7a2c"],
  "oro rosa": ["#f3d2c4", "#d49a82", "#9c6552"],
  negro: ["#4a4d52", "#232529", "#0d0e10"],
};
const ACCENT = {
  azul: "#2b5fd9", "azul noche": "#1d2f6f", "azul real": "#1f4fd1", celeste: "#6fb7e8",
  rojo: "#c8282d", naranja: "#ef7a1a", verde: "#2e9b4f", "verde lima": "#8cc63f",
  amarillo: "#e8c52a", rosa: "#e58aa8", blanco: "#f7f7f2", negro: "#15161a",
};

export function handStyle(item) {
  const n = ((item && item.name) || "").toLowerCase();
  let metal = "plata";
  if (/oro rosa/.test(n)) metal = "oro rosa";
  else if (/\boro\b/.test(n)) metal = "oro";
  else if (/negr/.test(n)) metal = "negro";
  const accents = Object.keys(ACCENT).filter((k) => n.includes(k));
  // "oro rosa" no cuenta como acento rosa
  const acc = accents.filter((k) => !(k === "rosa" && /oro rosa/.test(n)) && !(k === "negro" && metal === "negro"));
  let style = "mercedes";
  if (item) {
    if (item.category === "rmi" || /rmi/.test(n)) style = "rmi";
    else if (item.category === "varios" || /VAR/.test(item.id)) style = "varios";
  }
  return { metal, accent: acc[0] || null, accent2: acc[1] || null, style };
}

function uid() { return "h" + Math.random().toString(36).slice(2, 8); }

/**
 * Devuelve un <svg> con las agujas a las 10:10 (horaria 10, minutera 2, segundero ~7.5)
 * centrado en (cx, cy) del viewBox 0..1 y con radio de esfera R (fracción del ancho).
 */
export function mountedHandsSvg(item, cx, cy, R) {
  const { metal, accent, accent2, style } = handStyle(item);
  const [hi, mid, lo] = METAL[metal] || METAL.plata;
  const lume = accent ? ACCENT[accent] : (metal === "negro" ? "#d8dde3" : "#f3f1e4");
  const lume2 = accent2 ? ACCENT[accent2] : lume;
  const id = uid();
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 1 1");
  svg.setAttribute("class", "viewer-layer layer-hands");
  svg.setAttribute("aria-hidden", "true");
  const g = (rot, inner) => '<g transform="rotate(' + rot + ')">' + inner + "</g>";
  let hour = "", minute = "";
  if (style === "mercedes") {
    hour = '<path d="M-0.028,0.05 L-0.034,-0.30 L-0.02,-0.40 L0,-0.46 L0.02,-0.40 L0.034,-0.30 L0.028,0.05 Z" fill="url(#' + id + ')" stroke="' + lo + '" stroke-width="0.004"/>'
      + '<path d="M0,-0.10 L0,-0.25" stroke="' + lo + '" stroke-width="0.004"/>'
      + '<circle cx="0" cy="-0.30" r="0.052" fill="' + mid + '" stroke="' + lo + '" stroke-width="0.005"/>'
      + '<circle cx="0" cy="-0.30" r="0.041" fill="' + lume + '"/>'
      + '<path d="M0,-0.30 L0,-0.343 M0,-0.30 L-0.037,-0.278 M0,-0.30 L0.037,-0.278" stroke="' + mid + '" stroke-width="0.009" stroke-linecap="round"/>';
    minute = '<path d="M-0.024,0.06 L-0.028,-0.46 L-0.014,-0.56 L0,-0.64 L0.014,-0.56 L0.028,-0.46 L0.024,0.06 Z" fill="url(#' + id + ')" stroke="' + lo + '" stroke-width="0.004"/>'
      + '<path d="M0,-0.08 L0,-0.53" stroke="' + lume2 + '" stroke-width="0.018" stroke-linecap="round"/>';
  } else if (style === "rmi") {
    hour = '<path d="M-0.04,0.05 L-0.046,-0.30 L-0.03,-0.42 L0.03,-0.42 L0.046,-0.30 L0.04,0.05 Z" fill="url(#' + id + ')" stroke="' + lo + '" stroke-width="0.004"/>'
      + '<path d="M-0.018,-0.06 L-0.02,-0.36 L0.02,-0.36 L0.018,-0.06 Z" fill="' + lume + '"/>'
      + '<path d="M-0.03,-0.2 L0.03,-0.2" stroke="' + mid + '" stroke-width="0.008"/>';
    minute = '<path d="M-0.034,0.06 L-0.038,-0.46 L-0.022,-0.62 L0.022,-0.62 L0.038,-0.46 L0.034,0.06 Z" fill="url(#' + id + ')" stroke="' + lo + '" stroke-width="0.004"/>'
      + '<path d="M-0.014,-0.06 L-0.016,-0.56 L0.016,-0.56 L0.014,-0.06 Z" fill="' + lume2 + '"/>'
      + '<path d="M-0.026,-0.22 L0.026,-0.22 M-0.026,-0.38 L0.026,-0.38" stroke="' + mid + '" stroke-width="0.008"/>';
  } else {
    hour = '<path d="M-0.022,0.05 L-0.03,-0.28 L0,-0.47 L0.03,-0.28 L0.022,0.05 Z" fill="url(#' + id + ')" stroke="' + lo + '" stroke-width="0.004"/>'
      + '<path d="M0,-0.08 L0,-0.40" stroke="' + lume + '" stroke-width="0.014" stroke-linecap="round"/>';
    minute = '<path d="M-0.018,0.06 L-0.024,-0.44 L0,-0.66 L0.024,-0.44 L0.018,0.06 Z" fill="url(#' + id + ')" stroke="' + lo + '" stroke-width="0.004"/>'
      + '<path d="M0,-0.08 L0,-0.58" stroke="' + lume2 + '" stroke-width="0.012" stroke-linecap="round"/>';
  }
  const second = '<path d="M0,0.17 L0,-0.70" stroke="' + (accent && /rojo|naranja/.test(accent) ? ACCENT[accent] : mid) + '" stroke-width="0.007" stroke-linecap="round"/>'
    + '<circle cx="0" cy="0.13" r="0.018" fill="none" stroke="' + mid + '" stroke-width="0.006"/>'
    + '<path d="M0,-0.56 L0,-0.66" stroke="' + lume + '" stroke-width="0.012"/>';
  svg.innerHTML = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="0">'
    + '<stop offset="0" stop-color="' + lo + '"/><stop offset="0.45" stop-color="' + hi + '"/><stop offset="1" stop-color="' + mid + '"/></linearGradient>'
    + '<filter id="' + id + 's" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0.012" dy="0.018" stdDeviation="0.012" flood-color="#000" flood-opacity="0.45"/></filter></defs>'
    + '<g transform="translate(' + cx + ' ' + cy + ') scale(' + R + ')"><g filter="url(#' + id + 's)">'
    + g(300, hour) + g(60, minute) + g(222, second)
    + '</g><circle r="0.04" fill="' + mid + '" stroke="' + lo + '" stroke-width="0.006"/><circle r="0.018" fill="' + hi + '"/></g>';
  return svg;
}
