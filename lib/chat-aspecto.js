// Funciones puras del aspecto de la charla web: separador del día y cola de la burbuja.
const ZONA = "America/Argentina/Buenos_Aires";
const MS_POR_DIA = 86_400_000;
const DIAS_CON_NOMBRE = 7;
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const formatoDia = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" });

/** Día del calendario argentino de una fecha: { clave: "2026-12-09", dia, mes, anio, numero } o null si es inválida. */
function diaArgentino(valor) {
  const fecha = new Date(valor);
  if (valor == null || Number.isNaN(fecha.getTime())) return null;
  const { year, month, day } = Object.fromEntries(formatoDia.formatToParts(fecha).map(({ type, value }) => [type, value]));
  return { clave: `${year}-${month}-${day}`, dia: day, mes: month, anio: year, numero: Date.UTC(Number(year), Number(month) - 1, Number(day)) };
}

function etiquetaDe(dia, hoy) {
  const diferencia = Math.round((hoy.numero - dia.numero) / MS_POR_DIA);
  if (diferencia === 0) return "Hoy";
  if (diferencia === 1) return "Ayer";
  if (diferencia > 1 && diferencia < DIAS_CON_NOMBRE) return DIAS[new Date(dia.numero).getUTCDay()];
  return `${dia.dia}/${dia.mes}/${dia.anio}`;
}

/** "Hoy", "Ayer", el día de la semana (últimos 7 días) o "dd/mm/aaaa"; "" si la fecha no es válida. */
export function etiquetaDelDia(iso, ahora = new Date()) {
  const dia = diaArgentino(iso);
  const hoy = diaArgentino(ahora);
  return dia && hoy ? etiquetaDe(dia, hoy) : "";
}

/** "cliente" o "agencia" (José y el asesor son el mismo lado). */
const ladoDe = (autor) => (autor === "cliente" ? "cliente" : "agencia");

/**
 * Filas de la charla: un `{ tipo: "dia" }` cuando empieza un día y un `{ tipo: "mensaje", mensaje, conCola }` por mensaje.
 * `conCola`: primero de la tanda (otro lado —cliente o agencia— o día nuevo). Un mensaje sin hora válida sigue la tanda.
 */
export function armarFilas(mensajes, ahora = new Date()) {
  const hoy = diaArgentino(ahora);
  return mensajes.reduce(
    (estado, mensaje) => {
      const dia = diaArgentino(mensaje.hora);
      const diaNuevo = Boolean(dia && hoy && dia.clave !== estado.claveDelDia);
      const conCola = diaNuevo || estado.lado !== ladoDe(mensaje.autor);
      const filas = [
        ...estado.filas,
        ...(diaNuevo ? [{ tipo: "dia", clave: `dia-${mensaje.id}`, etiqueta: etiquetaDe(dia, hoy) }] : []),
        { tipo: "mensaje", mensaje, conCola },
      ];
      return { filas, lado: ladoDe(mensaje.autor), claveDelDia: diaNuevo ? dia.clave : estado.claveDelDia };
    },
    { filas: [], lado: null, claveDelDia: null },
  ).filas;
}

export const ESPERA_ESCRIBIENDO_MS = 90_000;

const transcurrido = ({ enviadoEn, ahora }) => (typeof enviadoEn === "number" ? ahora - enviadoEn : NaN);

/** "escribiendo…" mientras el último mensaje es del cliente, sin error, enviado desde esta pestaña hace menos de 90 s. */
export function mostrarEscribiendo({ ultimo, enviadoEn, ahora }) {
  const pasado = transcurrido({ enviadoEn, ahora });
  return ultimo?.autor === "cliente" && ultimo.estado !== "error" && pasado >= 0 && pasado < ESPERA_ESCRIBIENDO_MS;
}

/** Milisegundos que faltan para que se apague el "escribiendo…" (mínimo 0). */
export const msHastaApagar = ({ enviadoEn, ahora }) => Math.max(0, ESPERA_ESCRIBIENDO_MS - transcurrido({ enviadoEn, ahora }) || 0);
