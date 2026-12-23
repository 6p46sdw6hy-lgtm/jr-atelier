/** Configuración del sitio. Cambia estos valores sin tocar el resto del código. */
export const siteConfig = {
  brandName: "JR Atelier",
  brandInitials: "JR",
  tagline: "Relojería automática a medida · Inspiración aeronáutica",
  contactEmail: "jesusgonzalezreal@gmail.com",
  whatsappNumber: "34696730331",
  phoneDisplay: "+34 696 730 331",
  priceLabel: "Desde 200 €",
  formEndpoint: "",
};

/**
 * Movimientos mecánicos automáticos Seiko NH y precio según la esfera.
 * - NH35: esferas sin ventana o solo con fecha → 200 €
 * - NH36: esferas día-fecha (día de la semana y fecha) → 250 €
 * - NH38: esferas Nautilus → 250 €
 */
export const movements = {
  NH35: { calibre: "NH35", price: 200, detail: "automático, sin ventana o solo fecha" },
  NH36: { calibre: "NH36", price: 250, detail: "automático, día y fecha" },
  NH38: { calibre: "NH38", price: 250, detail: "automático, Nautilus" },
};

/** Esferas con ventana de día y fecha (day-date). Ahora mismo ninguna del catálogo lo es. */
export const dayDateDials = [];

export function movementForDial(dial) {
  if (!dial) return null;
  if (dial.category === "nautilus" || /^DIAL-NAUT/.test(dial.id)) return movements.NH38;
  if (dayDateDials.includes(dial.id)) return movements.NH36;
  return movements.NH35;
}

export function movementForModel(model) {
  if (!model) return null;
  if (/nautilus/i.test(model.name + " " + (model.blurb || ""))) return movements.NH38;
  if (model.id === "MOD-09") return { ...movements.NH35, price: 250 };
  return movements.NH35;
}

export function formatPrice(value) {
  return value + " €";
}
