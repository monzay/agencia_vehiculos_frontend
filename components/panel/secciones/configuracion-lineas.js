import { lineaDeEstado } from "@/lib/configuracion-indice";
import { sinDefinir } from "@/lib/condiciones-venta";
import { resumenHorarios } from "@/lib/horarios";

const unir = (nombres) => (nombres.length < 2 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`);

const listaONombre = (activo, lista, nombre) => (activo === true ? (lista.length > 0 ? lista : [nombre]) : []);

function resumenFinanciacion(e) {
  const nombres = [...listaONombre(e.trabajaBancos, e.bancos, "bancos"), ...listaONombre(e.trabajaFinancieras, e.financieras, "financieras")];
  return nombres.length > 0 ? unir(nombres) : "No financia";
}

function resumenMedios(e) {
  const medios = [
    [e.aceptaTarjetas, "tarjetas"],
    [e.aceptaCheques, "cheques"],
    [e.aceptaEfectivo, "efectivo"],
    [e.aceptaTransferencia, "transferencia"],
    [e.aceptaDolares, "dólares"],
  ];
  const aceptados = medios.filter(([acepta]) => acepta === true).map(([, nombre]) => nombre);
  return aceptados.length > 0 ? unir(aceptados) : "No acepta ningún medio";
}

const resumenGarantia = (e) => `${e.garantia ? "Con garantía" : "Sin garantía"} · ${e.recibeUsados ? "toma usados" : "no toma usados"}`;

function resumenReparto({ repartoActivo, activosEnReparto }) {
  if (!repartoActivo) return "Apagado";
  return activosEnReparto === 1 ? "1 asesor en el turno" : `${activosEnReparto} asesores en el turno`;
}

const resumenCredito = (vigente) => (vigente ? `Activa · política versión ${vigente.version}` : "Sin política publicada");

// Los datos de cada renglón del índice: sale de los hooks, así que sabe lo mismo que las partes.
function datosDeLasPartes({ temas, usuario }) {
  const { ubicacion, horarios, condiciones, reparto, chatWeb, credito } = temas;
  const deCondiciones = (parte, resumen) => ({
    sucio: condiciones.cambios[parte],
    error: condiciones.errorCarga,
    cargando: condiciones.cargando,
    sinDefinir: sinDefinir(condiciones.estado, parte),
    resumen: resumen(condiciones.estado),
  });
  return {
    ubicacion: { sucio: ubicacion.sucio, resumen: ubicacion.form.direccion || "Sin dirección cargada" },
    horarios: { sucio: horarios.sucio, resumen: resumenHorarios(horarios.mapa) },
    financiacion: deCondiciones("financiacion", resumenFinanciacion),
    medios: deCondiciones("medios", resumenMedios),
    garantia: deCondiciones("garantia", resumenGarantia),
    reparto: { resumen: resumenReparto(reparto) },
    "chat-web": {
      error: chatWeb.errorCarga,
      cargando: chatWeb.cargando,
      resumen: chatWeb.config?.chatWebActivo ? "Prendido" : "Apagado",
    },
    credito: { sucio: credito.sucio, error: credito.errorCarga, cargando: credito.cargando, resumen: resumenCredito(credito.vigente) },
    "mis-datos": { sucio: temas.misDatos.sucio, resumen: usuario?.email || "" },
  };
}

// { [parte]: { texto, aviso } }: el renglón de cada parte y si hay algo que atender (se pinta distinto).
export function lineasDelIndice({ temas, usuario }) {
  return Object.fromEntries(
    Object.entries(datosDeLasPartes({ temas, usuario })).map(([id, datos]) => {
      const estado = { sucio: false, error: null, cargando: false, sinDefinir: 0, ...datos };
      const aviso = Boolean(estado.sucio || estado.error || estado.sinDefinir > 0);
      return [id, { texto: lineaDeEstado(estado), aviso }];
    }),
  );
}
