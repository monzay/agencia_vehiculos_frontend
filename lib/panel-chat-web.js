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

export const MOTIVO_SIN_CHAT_WEB = "El chat web no está disponible";

/**
 * Qué canales se ofrecen para responder. Web depende de que el chat web esté configurado (`tunelDisponible`);
 * no depende de la ventana ni del interruptor.
 * `configuracion` ("cargando" | "error" | "lista"): mientras no se sepa, ninguno de los dos se ofrece.
 * @param {{ ventanaAbierta: boolean, whatsappSoloBot: boolean, rol?: string|null, configuracion?: string, tunelDisponible?: boolean }} datos
 */
export function opcionesDeCanal({ ventanaAbierta, whatsappSoloBot, rol, configuracion = "lista", tunelDisponible = false }) {
  const motivoWhatsApp = motivoDeWhatsApp({ ventanaAbierta, whatsappSoloBot, rol, configuracion });
  const motivoWeb = motivoDeWeb({ configuracion, tunelDisponible });
  return {
    web: motivoWeb ? { habilitado: false, motivo: motivoWeb } : { habilitado: true },
    whatsapp: motivoWhatsApp ? { habilitado: false, motivo: motivoWhatsApp } : { habilitado: true },
  };
}

function motivoDeWeb({ configuracion, tunelDisponible }) {
  if (configuracion === "error") return MOTIVO_SIN_CONFIGURACION;
  if (configuracion !== "lista") return MOTIVO_CARGANDO;
  return tunelDisponible ? null : MOTIVO_SIN_CHAT_WEB;
}

/**
 * El canal con el que arranca la caja: WhatsApp si se puede, si no Web, si no ninguno.
 * @param {ReturnType<typeof opcionesDeCanal>} opciones
 * @returns {"whatsapp"|"web"|null}
 */
export function canalDeEntrada(opciones) {
  if (opciones.whatsapp.habilitado) return "whatsapp";
  return opciones.web.habilitado ? "web" : null;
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

const AVISO_WHATSAPP_VOLVIO = "el cliente volvió a escribir por WhatsApp";

const avisoDeCambio = (canal, motivo) => `Se cambió a ${NOMBRES_CANAL[canal]}: ${motivo}`;

/**
 * El canal de la caja cuando cambian las opciones. `antes` es null en la primera carga; `elegido` es lo que eligió el
 * asesor (o null) y `enUso` el canal que había. Si lo elegido deja de servir, el canal nuevo pasa a ser el elegido
 * (no vuelve solo). Solo avisa de un cambio que el asesor no hizo; el cambio a mano lo maneja el componente.
 * @param {{ antes: ReturnType<typeof opcionesDeCanal>|null, ahora: ReturnType<typeof opcionesDeCanal>, elegido: "web"|"whatsapp"|null, enUso: "web"|"whatsapp"|null }} datos
 * @returns {{ canal: "web"|"whatsapp"|null, elegido: "web"|"whatsapp"|null, aviso: string|null }}
 */
export function siguienteCanal({ antes, ahora, elegido, enUso }) {
  if (elegido && ahora[elegido].habilitado) return { canal: elegido, elegido, aviso: null };
  const canal = canalDeEntrada(ahora);
  if (elegido) {
    return { canal, elegido: canal, aviso: canal ? avisoDeCambio(canal, ahora[elegido].motivo) : null };
  }
  if (antes === null || enUso === null || canal === enUso || canal === null) return { canal, elegido: null, aviso: null };
  const motivo = ahora[enUso].habilitado ? AVISO_WHATSAPP_VOLVIO : ahora[enUso].motivo;
  return { canal, elegido: null, aviso: avisoDeCambio(canal, motivo) };
}

/**
 * El aviso que queda después de un intento de envío: se va solo si el envío salió bien.
 * @param {string|null} aviso
 * @param {boolean} salioBien
 */
export function avisoTrasEnvio(aviso, salioBien) {
  return salioBien ? null : aviso;
}
