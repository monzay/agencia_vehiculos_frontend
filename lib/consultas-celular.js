// Funciones puras de la charla del celular con ficha aparte (Consultas).

export const CLASIF_VARIANTE = { CALIENTE: "peligro", TIBIO: "alerta", FRIO: "info" };

/** Las insignias de la línea de estado: clasificación, seguimiento y asesor. No son interactivas. */
export function insigniasDeEstado({ clasificacion, atendido, asesor }) {
  return [
    ...(clasificacion ? [{ clave: "clasificacion", texto: clasificacion, variante: CLASIF_VARIANTE[clasificacion] || "neutral" }] : []),
    atendido
      ? { clave: "seguimiento", texto: "Atendida", variante: "exito" }
      : { clave: "seguimiento", texto: "Pendiente", variante: "alerta" },
    asesor
      ? { clave: "asesor", texto: asesor, variante: "info" }
      : { clave: "asesor", texto: "Sin asignar", variante: "neutral" },
  ];
}

/** La acción principal de la consulta: Avanzar, o Ver trámite / Ver seña si ya avanzó. `null` si no hay. */
export function accionPrincipal({ avance, puedeAvanzar, puedeVerAvance }) {
  if (avance) {
    return puedeVerAvance ? { tipo: "ver", texto: avance.tipo === "tramite" ? "Ver trámite" : "Ver seña" } : null;
  }
  return puedeAvanzar ? { tipo: "avanzar", texto: "Avanzar" } : null;
}

/** El botón de canal de la caja de texto: lo que dice, su nombre accesible y su tono. Sin canal disponible (`null`) es neutro. */
export function botonDeCanal(canal) {
  if (!canal) return { etiqueta: "Sin canal", aria: "Canal de respuesta: ninguno disponible. Ver motivos", tono: "neutro" };
  const etiqueta = canal === "whatsapp" ? "WhatsApp" : "Web";
  return { etiqueta, aria: `Canal de respuesta: ${etiqueta}. Cambiar canal`, tono: canal === "whatsapp" ? "whatsapp" : "web" };
}


/** Quién atiende la charla: la línea fina de la barra y la fila de la ficha. */
export function quienAtiende(botPausado) {
  return botPausado
    ? { quien: "persona", linea: "La estás atendiendo vos", ficha: "Una persona (el bot está en pausa)" }
    : { quien: "bot", linea: "La atiende el bot", ficha: "El bot (José)" };
}
