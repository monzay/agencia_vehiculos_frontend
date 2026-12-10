import { CLAVE_CREDENCIAL, nuevoIdDeMensaje } from "./chat.js";
import { codigoAsesor, mensajeConsultaVehiculo, obtenerUrlWhatsAppBotVehiculo } from "./constantes.js";

// "Consultar" con el chat web abierto: el botón deja un pendiente en sessionStorage y /chat lo manda solo.

export const CLAVE_PENDIENTE = "chat-web-consulta-pendiente";
export const VIGENCIA_PENDIENTE_MS = 10 * 60 * 1000;
export const RUTA_CHAT = "/chat";

const MAX_CARACTERES = 4096;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const esTexto = (valor) => typeof valor === "string" && valor.length >= 1 && valor.length <= MAX_CARACTERES;

/** Destino de "Consultar": "/chat" (y deja el pendiente) o la URL de WhatsApp de hoy. */
export function destinoDeConsultar({ texto, urlWhatsApp, local, sesion, ahora = Date.now, nuevoId = nuevoIdDeMensaje }) {
  try {
    const credencial = local.getItem(CLAVE_CREDENCIAL);
    if (!credencial) return urlWhatsApp;
    sesion.setItem(CLAVE_PENDIENTE, JSON.stringify({ texto, id: nuevoId(), credencial, hora: ahora() }));
    return RUTA_CHAT;
  } catch {
    return urlWhatsApp;
  }
}

export function borrarPendiente(sesion) {
  try {
    sesion.removeItem(CLAVE_PENDIENTE);
  } catch {
    // sin almacenamiento no hay nada que borrar
  }
}

function interpretar(crudo) {
  try {
    return JSON.parse(crudo);
  } catch {
    return undefined;
  }
}

function esPendienteReciente(pendiente, ahora) {
  if (!pendiente || typeof pendiente !== "object") return false;
  const { texto, id, hora } = pendiente;
  if (!esTexto(texto) || !UUID.test(id)) return false;
  if (typeof hora !== "number" || !Number.isFinite(hora)) return false;
  const edad = ahora - hora;
  return edad >= 0 && edad <= VIGENCIA_PENDIENTE_MS;
}

function esValido(pendiente, credencialGuardada, ahora) {
  return esPendienteReciente(pendiente, ahora) && esTexto(pendiente.credencial) && pendiente.credencial === credencialGuardada;
}

/** El pendiente válido para mandar ahora, o null (y si es inválido, lo borra). */
export function pendienteParaMandar({ local, sesion, ahora = Date.now }) {
  try {
    const crudo = sesion.getItem(CLAVE_PENDIENTE);
    if (crudo === null) return null;
    const pendiente = interpretar(crudo);
    if (esValido(pendiente, local.getItem(CLAVE_CREDENCIAL), ahora())) return pendiente;
    borrarPendiente(sesion);
    return null;
  } catch {
    return null;
  }
}

/**
 * El texto del pendiente reciente para llevarlo a WhatsApp cuando el chat no abre, o null. No mira la credencial.
 * El borrado lo hace quien llama (borrarPendiente).
 */
export function pendienteParaWhatsapp({ sesion, ahora = Date.now }) {
  try {
    const crudo = sesion.getItem(CLAVE_PENDIENTE);
    if (crudo === null) return null;
    const pendiente = interpretar(crudo);
    return esPendienteReciente(pendiente, ahora()) ? { texto: pendiente.texto } : null;
  } catch {
    return null;
  }
}

/**
 * Lo que hace un botón "Consultar" al tocarlo. Con el chat abierto va a /chat en la misma pestaña;
 * si no, abre WhatsApp. Con `evento` (un enlace que ya trae su href de WhatsApp) deja seguir el click normal.
 */
export function consultarVehiculo(vehiculo, nombreAgencia, evento) {
  const slug = codigoAsesor();
  const urlWhatsApp = obtenerUrlWhatsAppBotVehiculo(vehiculo, nombreAgencia, slug);
  let destino = urlWhatsApp;
  try {
    destino = destinoDeConsultar({ texto: mensajeConsultaVehiculo(vehiculo, nombreAgencia, slug), urlWhatsApp, local: localStorage, sesion: sessionStorage });
  } catch {
    // almacenamiento inaccesible: WhatsApp como hoy
  }
  if (destino === RUTA_CHAT) {
    evento?.preventDefault();
    window.location.assign(RUTA_CHAT);
    return;
  }
  if (!evento) window.open(urlWhatsApp, "_blank", "noopener,noreferrer");
}
