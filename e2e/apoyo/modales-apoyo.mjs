// Apoyo de e2e/modales-que-entran.spec.mjs: sesión del admin, API simulada y medición.
// Todo pedido a /api se intercepta, sea cual sea la dirección del backend (local o por túnel): los GET se
// responden con datos simulados y cualquier otro método se aborta. No se lee la base.

const METODOS_DE_LECTURA = ["GET", "HEAD", "OPTIONS"];
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
};

export const TAMANOS = [
  { ancho: 1366, alto: 650 },
  { ancho: 1093, alto: 520 },
  { ancho: 390, alto: 700 },
  { ancho: 740, alto: 360 },
];

// El front no mira dentro del token: /api/auth/me está simulado, alcanza con un texto fijo.
const TOKEN_SIMULADO = "token-simulado";

export const sobre = (data) => ({ ok: true, data });
const foto = (n) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"><rect width="96" height="64" fill="#789"/><text x="8" y="36" fill="#fff">${n}</text></svg>`)}`;

export const vehiculoSimulado = (ref, fotos) => ({
  id: Number(ref.replace(/\D/g, "")) || 1,
  ref,
  brand: "Marca E2E",
  model: `Modelo ${ref}`,
  version: "1.6 Full",
  year: 2019,
  kms: 45000,
  tipo: "auto",
  condicion: "usado",
  combustible: "nafta",
  precio: 12500000,
  precio_final: 12500000,
  precio_contado: 10500000,
  anticipo: 3000000,
  stock: 1,
  disponible: true,
  descripcion: "Full, único dueño, service al día. ".repeat(4),
  image: fotos[0] ?? "/placeholder.svg",
  imagenes: fotos,
  descuento: null,
  promociones: [],
  escaneosQr: 3,
});

export const SEIS_FOTOS = [1, 2, 3, 4, 5, 6].map(foto);
export const VEHICULOS = [vehiculoSimulado("E2E1", SEIS_FOTOS), vehiculoSimulado("E2E2", [])];

const BASE = {
  "/api/auth/me": sobre({ id: 1, nombre: "Admin E2E", email: "admin@e2e.test", rol: "admin" }),
  "/api/permisos/mias": sobre({ rol: "admin", secciones: [] }),
  "/api/vehiculos/admin/todos": sobre(VEHICULOS),
  "/api/config": sobre({}),
  "/api/leads/metricas": sobre({
    hoy: { clientes: 0, consultas: 0, calientes: 0, tibios: 0, frios: 0, ventas: 0, vistas: 0 },
    fluctuacion: { dia: [], semana: [], mes: [], anio: [] },
    topAutos: {},
    topVistas: [],
  }),
  "/api/novedades/consultas": sobre({ nuevas: 0, vistoAt: null }),
  "/api/novedades/clientes": sobre({ nuevas: 0, vistoAt: null }),
  "/api/novedades/financiacion": sobre({ nuevas: 0, vistoAt: null }),
  "/api/novedades/descuentos": sobre({ nuevas: 0, vistoAt: null }),
};

// `extra`: { "/ruta": datos | (url) => datos } que pisa o suma a la API simulada.
// Lo que no esté simulado responde una lista vacía.
export async function simularApi(page, extra = {}) {
  const respuestas = { ...BASE, ...extra };
  await page.route("**/api/**", (ruta) => {
    const pedido = ruta.request();
    if (!METODOS_DE_LECTURA.includes(pedido.method())) return ruta.abort();
    if (pedido.method() === "OPTIONS") return ruta.fulfill({ status: 204, headers: CORS });
    const url = new URL(pedido.url());
    const simulada = respuestas[url.pathname];
    const cuerpo = typeof simulada === "function" ? simulada(url) : simulada ?? sobre([]);
    return ruta.fulfill({ json: cuerpo, headers: CORS });
  });
}

export async function entrarAlPanel(page, extra) {
  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), TOKEN_SIMULADO);
  await simularApi(page, extra);
}

export async function irASeccion(page, nombre) {
  await page.goto("/admin");
  if ((page.viewportSize()?.width ?? 0) < 1024) await page.getByRole("button", { name: "Abrir menú" }).click();
  await page.locator("aside").getByText(nombre, { exact: true }).click();
}

export const visible = (page, selector) => page.locator(selector).locator("visible=true").first();

// Mide el modal de arriba: a cada control habilitado se llega desplazando (nada lo tapa ni
// queda fuera de la ventana) y ninguno se sale de la tarjeta. Devuelve los que fallan.
function medirModal() {
  const capas = [...document.querySelectorAll("body > .fixed.inset-0")];
  const dialogo = document.querySelector("[role=dialog]"); // la ficha de la consulta en el celular
  const tarjeta = dialogo ?? capas.at(-1)?.firstElementChild;
  if (!tarjeta) return null;
  const nombre = (c) =>
    String(c.closest("label")?.innerText || c.getAttribute("aria-label") || c.title || c.innerText || c.placeholder || "")
      .trim().split("\n")[0].slice(0, 30) || `${c.tagName} sin nombre`;
  const controles = [...tarjeta.querySelectorAll("input:not([type=hidden]):not(.hidden), select, textarea, button, a[href], label:has(input.hidden)")];
  const inalcanzables = [];
  const cortados = [];
  for (const c of controles) {
    c.scrollIntoView({ block: "center", inline: "center" });
    const r = c.getBoundingClientRect();
    if (!r.width || c.disabled) continue;
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const tapa = x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight ? document.elementFromPoint(x, y) : null;
    const esElMismo = tapa && (c.contains(tapa) || (tapa.tagName === "LABEL" && tapa.contains(c)));
    if (!esElMismo) inalcanzables.push(nombre(c));
    const t = tarjeta.getBoundingClientRect();
    if (r.right > t.right + 1 || r.left < t.left - 1) cortados.push(nombre(c));
  }
  const caja = tarjeta.getBoundingClientRect();
  const sobresale = caja.top < -1 || caja.bottom > innerHeight + 1;
  return { controles: controles.length, inalcanzables, cortados, sobresale };
}

export async function medirElModal(page) {
  await page.waitForTimeout(400); // termina la animación de entrada
  const medida = await page.evaluate(medirModal);
  if (!medida) throw new Error("No hay un modal abierto para medir");
  return medida;
}

// Falla si algún control del modal abierto no se alcanza.
export async function esperarQueEntre(expect, page, descripcion) {
  const m = await medirElModal(page);
  expect({ modal: descripcion, controles: m.controles, inalcanzables: m.inalcanzables, cortados: m.cortados, sobresale: m.sobresale }).toEqual({
    modal: descripcion,
    controles: m.controles,
    inalcanzables: [],
    cortados: [],
    sobresale: false, // la tarjeta entera cabe en la parte visible de la ventana
  });
}

// Baja el cuerpo desplazable de la tarjeta del modal de arriba hasta el final y devuelve
// cuántos px bajó (0 si no había nada que desplazar).
export function desplazarHastaElFinal(page) {
  return page.evaluate(() => {
    const tarjeta = document.querySelector("[role=dialog]") ?? [...document.querySelectorAll("body > .fixed.inset-0")].at(-1)?.firstElementChild;
    const cuerpo = [...tarjeta.querySelectorAll("*")].find((e) => e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY));
    if (!cuerpo) return 0;
    cuerpo.scrollTop = cuerpo.scrollHeight;
    return Math.round(cuerpo.scrollTop);
  });
}
