// Lógica pura del panel del chat web: autor y canal de cada mensaje, qué canal se ofrece y el contador del mes.

export const MOTIVO_INTERRUPTOR = "El admin desactivó los envíos por WhatsApp de los asesores";
export const MOTIVO_VENTANA = "Pasaron más de 24 h desde el último WhatsApp del cliente";

const NOMBRES_AUTOR = { cliente: "Cliente", jose: "José", asesor: "Asesor" };
const NOMBRES_CANAL = { web: "Web", whatsapp: "WhatsApp" };

/**
 * "Cliente · WhatsApp", "José · Web" o "Asesor · Martín · Web". Sin canal se toma como WhatsApp.
 * @param {{ canal?: string|null, remitente?: { autor?: string, nombre?: string } }} m
 * @returns {string}
 */
export function etiquetaDelMensaje(m) {
  const { autor, nombre } = m.remitente ?? {};
  const canal = NOMBRES_CANAL[m.canal] ?? NOMBRES_CANAL.whatsapp;
  return [NOMBRES_AUTOR[autor] ?? NOMBRES_AUTOR.cliente, nombre, canal].filter(Boolean).join(" · ");
}

/**
 * Qué canales se ofrecen para responder. La web no depende de la ventana ni del interruptor.
 * @param {{ ventanaAbierta: boolean, whatsappSoloBot: boolean, rol: string }} datos
 */
export function opcionesDeCanal({ ventanaAbierta, whatsappSoloBot, rol }) {
  const motivo =
    rol === "asesor" && whatsappSoloBot ? MOTIVO_INTERRUPTOR : !ventanaAbierta ? MOTIVO_VENTANA : null;
  return { web: { habilitado: true }, whatsapp: motivo ? { habilitado: false, motivo } : { habilitado: true } };
}

const numero = (n) => Number(n ?? 0).toLocaleString("es-AR");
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
