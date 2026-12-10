import { WHATSAPP_BOT, WHATSAPP_BOT_PRODUCCION } from "./constantes.js";

// Todo lo del chat web que no es dibujo. Las dependencias (fetch, almacenamiento,
// documento, reloj) se inyectan para probarlo sin red ni navegador.

export const CLAVE_CREDENCIAL = "chat-web-credencial";
export const INTERVALO_LECTURA_MS = 4000;
export const MAX_FOTOS = 3;
export const MAX_BYTES_ARCHIVO = 5 * 1024 * 1024;
export const MAX_SEGUNDOS_AUDIO = 120;
export const TIPOS_DE_FOTO = ["image/jpeg", "image/png", "image/webp"];
export const TIPOS_DE_AUDIO = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg"];

const FOTOS_EN_BURBUJA = 4;
const REF_VALIDA = /^[A-Za-z0-9-]{1,20}$/;
const SUFIJO_BLOB_PUBLICO = ".public.blob.vercel-storage.com";
const ESPERA_REINTENTO_MS = 600;
const MB = 1024 * 1024;
const TIMEOUT_PEDIDO_MS = 15000;

const SOLO_DIGITOS = /^\d+$/;
const TELEFONO_VALIDO = /^[0-9 ()+-]{1,20}$/;
const DIGITOS_MINIMOS = 10;
export const TEXTO_SEGUIR = "Quiero seguir con mi consulta";

/** Acepta hasta 20 caracteres de [0-9 ()+-] con al menos 10 dígitos. */
export const telefonoValido = (texto) =>
  typeof texto === "string" && TELEFONO_VALIDO.test(texto) && texto.replace(/\D/g, "").length >= DIGITOS_MINIMOS;

/** Enlace a WhatsApp del bot para pedir un enlace nuevo. Sin código de asesor. Un número con algo que no es dígito cae al de producción. */
export function urlParaSeguir(numero = WHATSAPP_BOT) {
  const destino = SOLO_DIGITOS.test(numero) ? numero : WHATSAPP_BOT_PRODUCCION;
  return `https://wa.me/${destino}?text=${encodeURIComponent(TEXTO_SEGUIR)}`;
}

export const baseDelBackend = () => process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

/** Prefijo del Blob simulado: solo existe en desarrollo. */
export const blobPublicoDeEntorno = () => (process.env.NODE_ENV === "production" ? undefined : `${baseDelBackend()}/api/dev/blob-simulado/`);

/** UUID v4: `randomUUID` si existe; si no (contextos viejos o sin HTTPS), con `getRandomValues`. */
export function nuevoIdDeMensaje(cripto = globalThis.crypto) {
  if (typeof cripto?.randomUUID === "function") return cripto.randomUUID();
  const bytes = cripto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function errorHttp(status, extra = {}) {
  return Object.assign(new Error(`El servidor respondió ${status}`), { status, ...extra });
}

async function leerJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export function crearClienteChat({ fetch = globalThis.fetch, base, almacen = globalThis.localStorage } = {}) {
  // Un almacenamiento que lanza (modo privado, bloqueado) no puede romper el chat: se usa la memoria.
  let enMemoria = null;
  const credencial = () => {
    try {
      return almacen?.getItem(CLAVE_CREDENCIAL) ?? enMemoria;
    } catch {
      return enMemoria;
    }
  };
  const olvidar = () => {
    enMemoria = null;
    try {
      almacen?.removeItem(CLAVE_CREDENCIAL);
    } catch {
      // sin almacenamiento: ya se olvidó la copia en memoria
    }
  };
  const guardar = (valor) => {
    enMemoria = valor;
    try {
      almacen?.setItem(CLAVE_CREDENCIAL, valor);
    } catch {
      // queda solo en memoria
    }
  };

  async function pedir(ruta, { metodo = "GET", cuerpo, vencidoCon401 = false } = {}) {
    const encabezados = {};
    if (cuerpo !== undefined) encabezados["Content-Type"] = "application/json";
    const actual = credencial();
    if (actual) encabezados.Authorization = `Bearer ${actual}`;
    const res = await fetch(`${base}${ruta}`, { method: metodo, headers: encabezados, signal: AbortSignal.timeout(TIMEOUT_PEDIDO_MS), ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}) });
    if (res.status === 401 && vencidoCon401) {
      olvidar();
      throw errorHttp(401, { vencido: true });
    }
    if (!res.ok) throw errorHttp(res.status);
    return leerJson(res);
  }

  function guardarSiEsOk(respuesta) {
    if (respuesta.estado === "ok" && respuesta.credencial) guardar(respuesta.credencial);
    return respuesta;
  }

  return {
    credencial,
    olvidar,
    entrar: async (codigo) => guardarSiEsOk(await pedir("/api/chat/entrar", { metodo: "POST", cuerpo: { codigo } })),
    verificar: async (codigo, telefono) => guardarSiEsOk(await pedir("/api/chat/verificar", { metodo: "POST", cuerpo: { codigo, telefono } })),
    leer: async (desde) => {
      const { mensajes, hayMas } = await pedir(`/api/chat/mensajes?desde=${Number(desde) || 0}`, { vencidoCon401: true });
      return { mensajes, hayMas };
    },
    enviar: (mensaje) => pedir("/api/chat/mensajes", { metodo: "POST", cuerpo: mensaje, vencidoCon401: true }),
  };
}

const esperarPorDefecto = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
const sePuedeReintentar = (error) => !error?.vencido && (error?.status === undefined || error.status >= 500);

/** Reintenta con EL MISMO id ante un error de red o un 5xx; un 4xx o el vencido no. */
export async function enviarConReintento(cliente, mensaje, { intentos = 3, esperar = esperarPorDefecto } = {}) {
  for (let intento = 1; ; intento += 1) {
    try {
      return await cliente.enviar(mensaje);
    } catch (error) {
      if (intento >= intentos || !sePuedeReintentar(error)) throw error;
      await esperar(ESPERA_REINTENTO_MS * intento);
    }
  }
}

/** Sin repetidos por id (gana el que ya estaba), en orden por id numérico. No muta. */
export function juntarMensajes(actuales, nuevos) {
  const porId = new Map(actuales.map((mensaje) => [mensaje.id, mensaje]));
  const tamañoInicial = porId.size;
  for (const mensaje of nuevos) if (!porId.has(mensaje.id)) porId.set(mensaje.id, mensaje);
  if (porId.size === tamañoInicial) return actuales;
  return [...porId.values()].sort((a, b) => Number(a.id) - Number(b.id));
}

/** Quita las burbujas provisorias cuyo `id` ya aparece como `idEnvio` en un mensaje del servidor. Nunca compara texto. No muta. */
export function sinReflejados(locales, mensajes) {
  const idsDelServidor = new Set(mensajes.map((mensaje) => mensaje.idEnvio).filter(Boolean));
  return locales.filter((local) => !idsDelServidor.has(local.id));
}

const relojDelNavegador = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (id) => globalThis.clearTimeout(id),
};

/** Lee cada `intervaloMs` solo con la pestaña a la vista; al volver a verse lee enseguida. */
export function crearLector({ leer, alLeer, alFallar, intervaloMs = INTERVALO_LECTURA_MS, documento = globalThis.document, reloj = relojDelNavegador }) {
  let temporizador = null;
  let enCurso = null;
  let activo = false;
  const estaVisible = () => documento.visibilityState === "visible";

  function leerAhora() {
    if (enCurso) return enCurso;
    enCurso = (async () => {
      try {
        alLeer(await leer());
      } catch (error) {
        alFallar?.(error);
      } finally {
        enCurso = null;
      }
    })();
    return enCurso;
  }

  function programar() {
    reloj.clearTimeout(temporizador);
    temporizador = reloj.setTimeout(alToque, intervaloMs);
  }

  async function alToque() {
    temporizador = null;
    if (estaVisible()) await leerAhora();
    if (activo) programar();
  }

  async function alCambiarVisibilidad() {
    if (!activo || !estaVisible()) return;
    reloj.clearTimeout(temporizador);
    await leerAhora();
    if (activo) programar();
  }

  return {
    leerAhora,
    iniciar() {
      if (activo) return;
      activo = true;
      documento.addEventListener("visibilitychange", alCambiarVisibilidad);
      programar();
    },
    detener() {
      activo = false;
      reloj.clearTimeout(temporizador);
      temporizador = null;
      documento.removeEventListener("visibilitychange", alCambiarVisibilidad);
    },
  };
}

function esDelBlobPublico(texto) {
  try {
    const url = new URL(texto);
    return url.protocol === "https:" && !url.username && !url.password && url.hostname.endsWith(SUFIJO_BLOB_PUBLICO);
  } catch {
    return false;
  }
}

/**
 * Lo que muestra la burbuja con fotos de un auto. Nunca usa una URL que no sea del Blob
 * público (o del prefijo `blobPublico` de desarrollo) ni la ficha que mande el backend.
 */
export function fotosDeLaBurbuja(fotos, { blobPublico } = {}) {
  if (!fotos) return null;
  const prefijo = blobPublico ? (blobPublico.endsWith("/") ? blobPublico : `${blobPublico}/`) : null;
  const permitida = (url) => typeof url === "string" && (esDelBlobPublico(url) || (prefijo !== null && url.startsWith(prefijo)));
  const validas = (Array.isArray(fotos.urls) ? fotos.urls : []).filter(permitida);
  const ref = typeof fotos.ref === "string" && REF_VALIDA.test(fotos.ref) ? fotos.ref : null;
  return { ref, ficha: ref ? `/catalogo/${ref}` : null, urls: validas.slice(0, FOTOS_EN_BURBUJA), hayMas: validas.length > FOTOS_EN_BURBUJA };
}

const NOMBRE_DEL_TIPO = { "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WEBP" };

function aBase64(bytes) {
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

/** Archivo (foto o audio) al formato del POST: `{ media_type, data }` con base64 sin prefijo. */
export async function archivoAEnvio(file, { tipos, maxBytes }) {
  if (!tipos.includes(file.type)) {
    const aceptados = tipos.map((tipo) => NOMBRE_DEL_TIPO[tipo] ?? tipo).join(", ");
    throw new Error(`Ese tipo de archivo no se puede enviar. Tiene que ser ${aceptados}.`);
  }
  if (file.size > maxBytes) throw new Error(`El archivo pesa más de ${Math.round(maxBytes / MB)} MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { media_type: file.type, data: aBase64(bytes) };
}

const formatoHora = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function horaCorta(iso) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  const partes = Object.fromEntries(formatoHora.formatToParts(fecha).map(({ type, value }) => [type, value]));
  return `${partes.hour}:${partes.minute}`;
}
