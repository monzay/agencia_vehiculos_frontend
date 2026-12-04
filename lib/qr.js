// Funciones puras del QR por vehículo (sin dependencias, para poder probarlas con node:test).

const sinBarraFinal = (texto) => String(texto).trim().replace(/\/+$/, "");

// A dónde lleva /v/<ref>: la ficha, marcada como entrada por QR.
export function destinoDelQr(ref) {
  return `/catalogo/${encodeURIComponent(ref)}?origen=qr`;
}

// Dirección del sitio que lleva el QR: la variable si viene, si no la del panel.
// `esPrueba` avisa que un QR con localhost no sirve para pegar en un auto.
export function sitioDelQr(variable, direccionDelPanel) {
  const cargada = typeof variable === "string" ? variable.trim() : "";
  const sitio = sinBarraFinal(cargada || direccionDelPanel || "");
  let host = "";
  try {
    host = new URL(sitio).hostname;
  } catch {
    host = "";
  }
  return { sitio, esPrueba: host === "localhost" || host === "127.0.0.1" };
}

// Lo que se codifica en el QR: <sitio>/v/<ref>, sin barra doble.
export function urlDelQr(ref, sitio) {
  return `${sinBarraFinal(sitio)}/v/${encodeURIComponent(ref)}`;
}

// Minúsculas, sin acentos, y todo lo que no sea letra o número pasa a un guion.
function aGuiones(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function nombreArchivoQr(auto) {
  const partes = [auto.ref, auto.brand, auto.model, auto.year].map(aGuiones).filter(Boolean);
  return `qr-ref-${partes.join("-")}.png`;
}

// Texto bajo el QR. Nunca lleva el precio: cambia cada mes.
export function etiquetaQr(auto) {
  return `Ref ${auto.ref} · ${auto.brand} ${auto.model} ${auto.year}`;
}

// Solo "qr" cuenta como entrada por QR; cualquier otra cosa es una visita común.
export function origenDeLaVisita(valor) {
  return valor === "qr" ? "qr" : undefined;
}

// Un escaneo por auto y por pestaña. El árbol RSC que guarda Next conserva `origen="qr"`:
// al volver con "atrás" la ficha monta de nuevo y sin esta marca sumaría otro escaneo.
// `almacen` tiene getItem/setItem (en el navegador, sessionStorage); si falta o falla, cuenta como qr.
export function origenParaRegistrar(origen, ref, almacen) {
  if (origen !== "qr") return undefined;
  const clave = `qr-escaneo:${ref}`;
  try {
    if (almacen.getItem(clave)) return undefined;
    almacen.setItem(clave, "1");
  } catch {
    // Almacenamiento bloqueado (Safari privado) o inexistente: se cuenta como hasta ahora.
  }
  return "qr";
}

const SITUACIONES = {
  senado: {
    titulo: "Este auto está señado",
    detalle: "Si vuelve a estar a la venta, lo vas a ver acá de nuevo.",
  },
  en_tramite: {
    titulo: "Este auto está en trámite",
    detalle: "Si vuelve a estar a la venta, lo vas a ver acá de nuevo.",
  },
  vendido: {
    titulo: "Este auto ya se vendió",
    detalle: "Ya tiene nuevo dueño.",
  },
  no_disponible: {
    titulo: "Vehículo no encontrado",
    detalle: "Puede que ya no esté a la venta o que el enlace no sea válido.",
  },
};

export function textoDeLaSituacion(estado) {
  return SITUACIONES[estado] ?? SITUACIONES.no_disponible;
}
