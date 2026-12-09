// Funciones puras de la lista de Consultas (estructura de WhatsApp).
import { etiquetaDelDia } from "./chat-aspecto.js";

const formatoHora = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Argentina/Buenos_Aires",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "14:05" si es de hoy (hora argentina), "Ayer", el día de la semana o "dd/mm/aaaa"; "" si la fecha no es válida. */
export function horaDeLaFila(iso, ahora = new Date()) {
  const etiqueta = etiquetaDelDia(iso, ahora);
  return etiqueta === "Hoy" ? formatoHora.format(new Date(iso)) : etiqueta;
}

/** En el celular se ve la lista o, con una consulta abierta, la charla a pantalla completa. */
export function vistaMovil({ abiertaId }) {
  return abiertaId ? "charla" : "lista";
}

/**
 * A qué sección lleva "Volver" en Consultas: la anterior si sigue permitida; si no, Resumen; si tampoco,
 * la primera otra sección permitida. `null` si el rol no tiene otra sección (el botón no se muestra).
 */
export function destinoDeVolver({ anterior, permitidas }) {
  const otras = permitidas.filter((id) => id !== "consultas");
  if (anterior && otras.includes(anterior)) return anterior;
  if (otras.includes("resumen")) return "resumen";
  return otras[0] ?? null;
}
