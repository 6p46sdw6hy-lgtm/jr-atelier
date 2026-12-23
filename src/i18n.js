/* Idioma ES / EN */
const KEY = "jr-atelier-lang";
let lang = "es";
try { lang = localStorage.getItem(KEY) === "en" ? "en" : "es"; } catch { lang = "es"; }

export const getLang = () => lang;
export function setLang(next) {
  lang = next === "en" ? "en" : "es";
  try { localStorage.setItem(KEY, lang); } catch { /* sin almacenamiento */ }
  document.documentElement.lang = lang;
}

const EN = {
  "Elige una pieza para ver tu reloj montado": "Choose a part to see your assembled watch",
  "Ocultar": "Hide",
  "Ver reloj": "Show watch",
  "Saltar al contenido": "Skip to content",
  "Relojería automática": "Automatic watchmaking",
  "Filosofía": "Philosophy",
  "Configurador": "Configurator",
  "Modelos": "Models",
  "Cómo funciona": "How it works",
  "Pedido": "Order",
  "Atelier de relojería automática": "Automatic watchmaking atelier",
  "Piezas a medida,": "Bespoke watches,",
  "con pulso de cabina.": "with a cockpit pulse.",
  "Relojería automática: cada pieza monta un movimiento mecánico automático Seiko NH. Elige caja y brazalete, bisel, esfera y agujas, o parte de un modelo ya montado, y mira tu reloj montado en tiempo real. El precio se calcula según la esfera: NH35 · 200 €, NH36 · 250 €, NH38 Nautilus · 250 €.":
    "Automatic watchmaking: every piece is fitted with a Seiko NH automatic mechanical movement. Choose case and bracelet, bezel, dial and hands, or start from an assembled model, and see your watch assembled in real time. The price is set by the dial: NH35 · €200, NH36 · €250, NH38 Nautilus · €250.",
  "Configurar mi reloj": "Configure my watch",
  "Ver modelos hechos": "See finished models",
  "Desde 200 € · Movimientos automáticos Seiko NH · Elaboración artesanal en 3 semanas": "From €200 · Seiko NH automatic movements · Handcrafted in 3 weeks",
  "Movimientos automáticos Seiko NH": "Seiko NH automatic movements",
  "NH35 · 200 €": "NH35 · €200",
  "sin ventana o solo fecha": "no window or date only",
  "NH36 · 250 €": "NH36 · €250",
  "día y fecha": "day and date",
  "NH38 Nautilus · 250 €": "NH38 Nautilus · €250",
  "esferas Nautilus": "Nautilus dials",
  "Filosofía de vuelo": "Flight philosophy",
  "«El tiempo es lo único que no vuelve. Llevar la precisión en tu muñeca es elegir con qué rigor —y con qué belleza— decides vivirlo.»":
    "“Time is the only thing that never comes back. Wearing precision on your wrist is choosing how rigorously — and how beautifully — you live it.”",
  "En aviación no existe el «más o menos»: cada grado de rumbo, cada segundo en cabina y cada lectura de un instrumento responden a una búsqueda silenciosa de lo óptimo. Esa misma disciplina guía cada reloj que nace en nuestro taller.":
    "In aviation there is no “more or less”: every degree of heading, every second in the cockpit and every instrument reading answer a silent search for the optimum. That same discipline guides every watch born in our workshop.",
  "No montamos piezas en serie para llenar vitrinas. Ensamblamos a mano, uno a uno, para quienes entienden que la verdadera calidad no necesita ruido: se siente al llevar la precisión en la muñeca, en la calma de una esfera limpia y en el orgullo de una pieza irrepetible elegida por ti hasta la última aguja.":
    "We do not assemble series pieces to fill display cases. We assemble by hand, one by one, for those who understand that true quality needs no noise: you feel it wearing precision on your wrist, in the calm of a clean dial and in the pride of a one-of-a-kind piece chosen by you down to the last hand.",
  "El valor del tiempo": "The value of time",
  "Un reloj no solo mide horas: te recuerda hacia dónde vuelas y a qué decides entregar cada minuto.": "A watch does not just measure hours: it reminds you where you are flying and what you choose to give each minute to.",
  "Precisión en tu muñeca": "Precision on your wrist",
  "Inspirados en la instrumentación de cabina: legibilidad limpia, equilibrio mecánico y cero concesiones en lo esencial.": "Inspired by cockpit instruments: clean legibility, mechanical balance and zero compromise on what matters.",
  "Pasión por lo óptimo": "Passion for the optimum",
  "Cada caja, esfera y juego de agujas se selecciona y ensambla a mano con la calma que merece una pieza para años.": "Every case, dial and set of hands is selected and assembled by hand with the care a piece meant to last years deserves.",
  "Lleva en tu muñeca la precisión que exige volar.": "Wear on your wrist the precision that flying demands.",
  "Diseñar mi pieza ahora": "Design my piece now",
  "Arma tu reloj automático paso a paso": "Build your automatic watch step by step",
  "Caja y brazalete, caja, bisel, brazalete, esfera y agujas. Ves el reloj montado, el calibre Seiko NH y el precio en tiempo real.": "Case and bracelet, case, bezel, bracelet, dial and hands. You see the assembled watch, the Seiko NH calibre and the price in real time.",
  "Tu reloj montado": "Your assembled watch",
  "Vista previa del montaje": "Assembly preview",
  "1 · Caja y brazalete": "1 · Case & bracelet",
  "2 · Caja": "2 · Case",
  "3 · Bisel": "3 · Bezel",
  "4 · Brazalete": "4 · Bracelet",
  "5 · Esfera": "5 · Dial",
  "6 · Agujas": "6 · Hands",
  "7 · Resumen": "7 · Summary",
  "Anterior": "Previous",
  "Siguiente": "Next",
  "Tu selección": "Your selection",
  "Resumen": "Summary",
  "Elaboración artesanal en 3 semanas": "Handcrafted in 3 weeks",
  "Pedir esta configuración": "Order this configuration",
  "Empezar de nuevo": "Start over",
  "Modelos hechos": "Finished models",
  "Piezas ya montadas": "Already assembled pieces",
  "Abre una foto para verla en grande y pide ese modelo con su código.": "Open a photo to see it larger and order that model with its code.",
  "Del encargo a la pieza": "From order to piece",
  "Elige": "Choose",
  "Configura caja y brazalete, bisel, esfera y agujas, o señala un modelo hecho con su código.": "Configure case and bracelet, bezel, dial and hands, or pick a finished model with its code.",
  "Consulta": "Ask us",
  "Envía el resumen con calibre y precio por WhatsApp o correo. Te confirmamos disponibilidad.": "Send the summary with calibre and price via WhatsApp or email. We confirm availability.",
  "Montaje": "Assembly",
  "Cuando aceptas la propuesta, ensamblamos tu pieza a mano con un plazo de elaboración de 3 semanas y acordamos la entrega.": "Once you accept the proposal, we assemble your piece by hand within 3 weeks and arrange delivery.",
  "Pedido y contacto": "Order & contact",
  "Cuéntanos qué quieres montar": "Tell us what you want to build",
  "El formulario prepara el mensaje. No hay pago en la web.": "The form prepares the message. There is no payment on the website.",
  "Nombre": "Name",
  "Teléfono / WhatsApp": "Phone / WhatsApp",
  "Notas": "Notes",
  "Indica al menos un email o un teléfono para poder responderte.": "Please give at least an email or a phone number so we can reply.",
  "Pedir por WhatsApp": "Order via WhatsApp",
  "Pedir por email": "Order by email",
  "Copiar resumen": "Copy summary",
  "Contacto directo": "Direct contact",
  "Relojería automática Seiko NH · Desde 200 € · Elaboración en 3 semanas.": "Seiko NH automatic watchmaking · From €200 · Handcrafted in 3 weeks.",
  "JR Atelier · Relojería automática a medida · Inspiración aeronáutica": "JR Atelier · Bespoke automatic watchmaking · Aviation inspiration",
  "Ver resumen": "View summary",
  "Cerrar": "Close",
  "Pedir este modelo": "Order this model",
  "Desde 200 €": "From €200",
  "Sin selección": "No selection",
  // dinámicos
  "Elige las piezas y aquí verás tu reloj montado.": "Choose the pieces and your assembled watch will appear here.",
  "Agujas elegidas": "Selected hands",
  "Vista previa del montaje": "Assembly preview",
  "Revisa tu configuración": "Review your configuration",
  "Sin elegir": "Not selected",
  "Caja y brazalete (conjunto)": "Case & bracelet (set)",
  "Caja": "Case",
  "Bisel": "Bezel",
  "Brazalete": "Bracelet",
  "Esfera": "Dial",
  "Agujas": "Hands",
  "Modelo": "Model",
  "Ir al pedido": "Go to order",
  "Jubilee": "Jubilee",
  "Caucho": "Rubber",
  "Solo caja": "Case only",
  "Nautilus": "Nautilus",
  "Esféricos": "Cushion",
  "Varios": "Various",
  "Mercedes": "Mercedes",
  "RMI": "RMI",
  "Insertos": "Inserts",
  "Submariner": "Submariner",
  "GMT": "GMT",
  "Yacht-Master": "Yacht-Master",
  "Cerámica": "Ceramic",
  "Daytona": "Daytona",
  "Brazalete Jubilee": "Jubilee bracelet",
  "Acero, eslabones Jubilee": "Steel, Jubilee links",
  "Correa de caucho": "Rubber strap",
  "Caucho deportivo": "Sport rubber",
  "Correa de cuero": "Leather strap",
  "Piel": "Leather",
  "Bisel de la caja (incluido)": "Case bezel (included)",
  "Bisel elegido": "Selected bezel",
  "Brazalete": "Bracelet",
  "Elige un bisel del catálogo o deja el que trae la caja.": "Choose a bezel from the catalogue or keep the one fitted to the case.",
  "Elige primero un conjunto (paso 1) o una caja (paso 2); después podrás elegir el bisel.": "First choose a set (step 1) or a case (step 2); then you can choose the bezel.",
  "Elige un conjunto de caja con brazalete (Jubilee o Caucho). Si prefieres combinar por separado, elige la caja en el paso 2 y el brazalete en el paso 4.": "Choose a case with bracelet set (Jubilee or Rubber). To combine separately, choose the case in step 2 and the bracelet in step 4.",
  "Tienes elegido un conjunto de caja y brazalete (paso 1). Si eliges aquí una caja sola, pasarás a combinar caja + brazalete por separado.": "You have chosen a case and bracelet set (step 1). If you choose a case only here, you will switch to combining case + bracelet separately.",
  "Elige la caja sola y después el brazalete en el paso 4 (Jubilee, Caucho o Cuero).": "Choose the case only and then the bracelet in step 4 (Jubilee, Rubber or Leather).",
  "Elige el brazalete o la correa para tu caja: Jubilee, Caucho o Cuero.": "Choose the bracelet or strap for your case: Jubilee, Rubber or Leather.",
  "Elige el brazalete o la correa (Jubilee, Caucho o Cuero). Si aún no has elegido caja, hazlo en el paso 1 (conjunto) o en el paso 2 (caja sola).": "Choose the bracelet or strap (Jubilee, Rubber or Leather). If you have not chosen a case yet, do it in step 1 (set) or step 2 (case only).",
  "Si quieres otro brazalete, elige una caja sola en el paso 2 y después el brazalete aquí.": "If you want a different bracelet, choose a case only in step 2 and then the bracelet here.",
  "Relojería automática Seiko NH. El precio se calcula según la esfera: NH35 (sin ventana o solo fecha) 200 € · NH36 (día y fecha) 250 € · NH38 Nautilus 250 €.": "Seiko NH automatic watchmaking. The price is set by the dial: NH35 (no window or date only) €200 · NH36 (day and date) €250 · NH38 Nautilus €250.",
  "Calibre según esfera · NH35 200 € · NH36 250 € · NH38 Nautilus 250 €": "Calibre depends on the dial · NH35 €200 · NH36 €250 · NH38 Nautilus €250",
  "automático, sin ventana o solo fecha": "automatic, no window or date only",
  "automático, día y fecha": "automatic, day and date",
  "automático, Nautilus": "automatic, Nautilus",
  "según esfera": "depends on the dial",
  "según esfera (desde 200 €)": "depends on the dial (from €200)",
  "brazalete (paso 4)": "bracelet (step 4)",
  "caja (paso 2)": "case (step 2)",
  "conjunto caja y brazalete (paso 1) o caja + brazalete (pasos 2 y 4)": "case and bracelet set (step 1) or case + bracelet (steps 2 and 4)",
  "esfera (paso 5)": "dial (step 5)",
  "agujas (paso 6)": "hands (step 6)",
  "Escribe tu nombre.": "Please enter your name.",
  "Indica un email o un teléfono.": "Please enter an email or a phone number.",
  "Elige un modelo o completa el configurador.": "Choose a model or complete the configurator.",
  "Se abrió WhatsApp con el resumen del pedido.": "WhatsApp opened with the order summary.",
  "Se abrió el correo con el resumen del pedido.": "Your email app opened with the order summary.",
  "Resumen copiado": "Summary copied",
  "Resumen copiado al portapapeles.": "Summary copied to clipboard.",
  "No se pudo enviar el formulario.": "The form could not be sent.",
  "Pedido": "Order",
  "Calibre": "Calibre",
  "Precio": "Price",
  "Teléfono": "Phone",
  "incluido": "included",
  "Conjunto": "Set",
};

export function t(text) {
  if (lang !== "en" || text == null) return text;
  return EN[text] ?? text;
}

export function price(value) {
  return lang === "en" ? "€" + value : value + " €";
}

const originals = new WeakMap();
export function translateDom(root = document.body) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    if (!originals.has(node)) originals.set(node, node.nodeValue);
    const orig = originals.get(node);
    // si otro render escribió texto nuevo en este nodo, ese pasa a ser el original
    if (node.nodeValue !== orig && node.nodeValue !== node.__jrLast) { originals.set(node, node.nodeValue); }
    const cur = originals.get(node);
    const trimmed = cur.trim();
    if (!trimmed) return;
    const translated = lang === "en" ? EN[trimmed] : null;
    node.nodeValue = translated ? cur.replace(trimmed, translated) : cur;
    node.__jrLast = node.nodeValue;
  });
  document.querySelectorAll("[placeholder]").forEach((el) => {
    if (!el.dataset.phEs) el.dataset.phEs = el.getAttribute("placeholder");
    el.setAttribute("placeholder", lang === "en" ? "Wrist size, finish, timing or any detail." : el.dataset.phEs);
  });
  document.querySelectorAll("[aria-label]").forEach((el) => {
    if (!el.dataset.alEs) el.dataset.alEs = el.getAttribute("aria-label");
    const es = el.dataset.alEs;
    const map = { "Anterior": "Previous", "Modelo anterior": "Previous model", "Modelo siguiente": "Next model", "Cerrar": "Close", "JR Atelier, inicio": "JR Atelier, home", "Principal": "Main", "Idioma": "Language" };
    el.setAttribute("aria-label", lang === "en" && map[es] ? map[es] : es);
  });
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.content = lang === "en"
    ? "JR Atelier. Bespoke automatic watchmaking with aviation inspiration. Configure case and bracelet, bezel, dial and hands, or order a finished model. Seiko NH automatic mechanical movements. From €200."
    : "JR Atelier. Relojería automática a medida con inspiración aeronáutica. Configura caja y brazalete, bisel, esfera y agujas, o pide un modelo hecho. Movimientos mecánicos automáticos Seiko NH. Desde 200 €.";
  document.title = lang === "en" ? "JR Atelier · Bespoke automatic watchmaking" : "JR Atelier · Relojería automática a medida";
  document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === lang));
}
