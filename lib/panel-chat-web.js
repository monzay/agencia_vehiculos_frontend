// Lógica pura del panel del chat web: autor y canal de cada mensaje, qué canal se ofrece y el contador del mes.

export const MOTIVO_INTERRUPTOR = "El admin desactivó los envíos por WhatsApp de los asesores";
export const MOTIVO_VENTANA = "Pasaron más de 24 h desde el último WhatsApp del cliente";

const NOMBRES_AUTOR = { cliente: "Cliente", jose: "José", asesor: "Asesor" };
// El `autor` de la burbuja (cliente | bot | humano), por si el mensaje no trae `remitente`.
const AUTOR_DE_LA_BURBUJA = { cliente: "cliente", bot: "jose", humano: "asesor" };
export const MOTIVO_CARGANDO = "Cargando…";
export const MOTIVO_SIN_CONFIGURACION = "No se pudo leer la configuración";
const NOMBRES_CANAL = { web: "Web", whatsapp: "WhatsApp" };

/**
 * Las partes de la etiqueta de un mensaje: autor, nombre (solo si lo hay) y canal. Sin canal se toma como WhatsApp.
 * @param {{ canal?: string|null, autor?: string, remitente?: { autor?: string, nombre?: string } }} m
 */
export function partesDeLaEtiqueta(m) {
  const { autor: autorDelRemitente, nombre } = m.remitente ?? {};
  const candidato = autorDelRemitente ?? AUTOR_DE_LA_BURBUJA[m.autor];
  const autor = NOMBRES_AUTOR[candidato] ? candidato : "cliente";
  const canal = NOMBRES_CANAL[m.canal] ? m.canal : "whatsapp";
  return { autor, nombreAutor: NOMBRES_AUTOR[autor], nombre: nombre || null, canal, nombreCanal: NOMBRES_CANAL[canal] };
}

/**
 * "Cliente · WhatsApp", "José · Web" o "Asesor · Martín · Web".
 * @param {Parameters<typeof partesDeLaEtiqueta>[0]} m
 * @returns {string}
 */
export function etiquetaDelMensaje(m) {
  const { nombreAutor, nombre, nombreCanal } = partesDeLaEtiqueta(m);
  return [nombreAutor, nombre, nombreCanal].filter(Boolean).join(" · ");
}

/**
 * Qué canales se ofrecen para responder. La web no depende de la ventana ni del interruptor.
 * `configuracion` ("cargando" | "error" | "lista"): mientras no se sepa el interruptor, WhatsApp no se ofrece.
 * @param {{ ventanaAbierta: boolean, whatsappSoloBot: boolean, rol?: string|null, configuracion?: string }} datos
 */
export function opcionesDeCanal({ ventanaAbierta, whatsappSoloBot, rol, configuracion = "lista" }) {
  const motivo = motivoDeWhatsApp({ ventanaAbierta, whatsappSoloBot, rol, configuracion });
  return { web: { habilitado: true }, whatsapp: motivo ? { habilitado: false, motivo } : { habilitado: true } };
}

function motivoDeWhatsApp({ ventanaAbierta, whatsappSoloBot, rol, configuracion }) {
  if (configuracion === "error") return MOTIVO_SIN_CONFIGURACION;
  if (configuracion !== "lista" || !rol) return MOTIVO_CARGANDO;
  if (rol === "asesor" && whatsappSoloBot) return MOTIVO_INTERRUPTOR;
  return ventanaAbierta ? null : MOTIVO_VENTANA;
}

const numero = (n) => (n == null ? "—" : Number(n).toLocaleString("es-AR"));
const plural = (n, singular, plurales) => (Number(n) === 1 ? singular : plurales);

/**
 * La línea del contador del mes: "78 mensajes de WhatsApp (3 plantillas) · 300 por la web".
 * @param {{ enviados?: number, plantillas?: number, web?: number, estimacion?: boolean }} whatsapp
 * @returns {{ texto: string, estimacion: boolean }}
 */
export function textoDelContador({ enviados, plantillas, web, estimacion } = {}) {
  const mensajes = `${numero(enviados)} ${plural(enviados, "mensaje", "mensajes")} de WhatsApp`;
  const deplantillas = `${numero(plantillas)} ${plural(plantillas, "plantilla", "plantillas")}`;
  return { texto: `${mensajes} (${deplantillas}) · ${numero(web)} por la web`, estimacion: estimacion === true };
}
