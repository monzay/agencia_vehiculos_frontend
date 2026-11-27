// Fecha de una consulta para el panel: "Hoy", "Ayer" o dd/mm/aaaa, siempre en hora de Argentina
// (los timestamps se guardan en UTC), y la hora aparte en 24 h ("hh:mm:ss").

const ZONA = "America/Argentina/Buenos_Aires";

const formato = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partes(fecha) {
  const p = Object.fromEntries(formato.formatToParts(fecha).map(({ type, value }) => [type, value]));
  return { anio: Number(p.year), mes: Number(p.month), dia: Number(p.day), hora: `${p.hour}:${p.minute}:${p.second}` };
}

// Número de día de calendario (sin horas), para comparar días sin depender del huso del navegador.
const numeroDeDia = ({ anio, mes, dia }) => Date.UTC(anio, mes - 1, dia) / 86_400_000;

export function fechaDeConsulta(iso, ahora = new Date()) {
  if (!iso) return { fecha: "—", hora: null };
  const consulta = partes(new Date(iso));
  const diferencia = numeroDeDia(partes(ahora)) - numeroDeDia(consulta);
  const dd = String(consulta.dia).padStart(2, "0");
  const mm = String(consulta.mes).padStart(2, "0");
  const fecha = diferencia === 0 ? "Hoy" : diferencia === 1 ? "Ayer" : `${dd}/${mm}/${consulta.anio}`;
  return { fecha, hora: consulta.hora };
}
