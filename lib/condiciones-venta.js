// Condiciones de venta de la agencia (bancos, financieras, garantía, usados).
// Funciones puras, sin React ni fetch: validan y arman el cuerpo del PUT con las mismas reglas que la API.

export const MAX_NOMBRES = 15;
export const MAX_NOMBRE = 80;
export const MAX_DETALLE = 200;

export const BOOLEANAS = ["trabajaBancos", "trabajaFinancieras", "garantia", "recibeUsados", "aceptaTarjetas", "aceptaCheques", "aceptaEfectivo", "aceptaTransferencia", "aceptaDolares"];
export const TIPOS_CUOTA = ["fija", "uva", "fija_y_uva"];

// Minúsculas y sin tildes, para detectar repetidos como lo hace la base.
const clave = (nombre) =>
  String(nombre).trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const recortar = (texto) => (typeof texto === "string" ? texto.trim() : "");
const detalleOVacio = (texto) => recortar(texto) || null;

export function aOpcion(valor) {
  if (valor === true) return "si";
  if (valor === false) return "no";
  return "sin_definir";
}

export function deOpcion(texto) {
  if (texto === "si") return true;
  if (texto === "no") return false;
  return null;
}

// Error al agregar un nombre a la lista, o null si se puede.
export function validarNombreNuevo(lista, nombre) {
  const limpio = recortar(nombre);
  if (!limpio) return "Escribí un nombre.";
  if (limpio.length > MAX_NOMBRE) return `El nombre puede tener hasta ${MAX_NOMBRE} caracteres.`;
  if ((lista ?? []).some((n) => clave(n) === clave(limpio))) return "Ese nombre ya está en la lista.";
  if ((lista ?? []).length >= MAX_NOMBRES) return `La lista admite hasta ${MAX_NOMBRES} nombres.`;
  return null;
}

function errorDeLista(lista) {
  if (!Array.isArray(lista)) return "La lista no es válida.";
  if (lista.length > MAX_NOMBRES) return `La lista admite hasta ${MAX_NOMBRES} nombres.`;
  const vistos = new Set();
  for (const nombre of lista) {
    if (typeof nombre !== "string") return "Los nombres tienen que ser texto.";
    const limpio = nombre.trim();
    if (!limpio) return "Hay un nombre vacío.";
    if (limpio.length > MAX_NOMBRE) return `Los nombres pueden tener hasta ${MAX_NOMBRE} caracteres.`;
    if (vistos.has(clave(limpio))) return `"${limpio}" está repetido.`;
    vistos.add(clave(limpio));
  }
  return null;
}

function errorDeDetalle(detalle) {
  if (detalle != null && typeof detalle !== "string") return "El detalle tiene que ser texto.";
  if (recortar(detalle).length > MAX_DETALLE) return `El detalle puede tener hasta ${MAX_DETALLE} caracteres.`;
  return null;
}

// { campo: mensaje }, vacío si está todo bien. Solo valida lo que se manda: lo que no aplica va vacío.
export function validarCondiciones(estado) {
  const errores = {};
  for (const campo of BOOLEANAS) {
    const valor = estado[campo];
    if (valor !== true && valor !== false && valor !== null) errores[campo] = "Elegí Sí, No o Sin definir.";
  }
  if (estado.tiposCuota !== null && !TIPOS_CUOTA.includes(estado.tiposCuota)) {
    errores.tiposCuota = "Elegí un tipo de cuota válido.";
  }
  const listas = [
    ["trabajaBancos", "bancos"],
    ["trabajaFinancieras", "financieras"],
    ["aceptaTarjetas", "tarjetas"],
    ["aceptaCheques", "cheques"],
  ];
  for (const [interruptor, lista] of listas) {
    if (estado[interruptor] !== true) continue;
    const error = errorDeLista(estado[lista]);
    if (error) errores[lista] = error;
  }
  const detalles = [
    ["garantia", "garantiaDetalle", (v) => v === true || v === false],
    ["recibeUsados", "usadosDetalle", (v) => v === true],
  ];
  for (const [interruptor, detalle, aplica] of detalles) {
    if (!aplica(estado[interruptor])) continue;
    const error = errorDeDetalle(estado[detalle]);
    if (error) errores[detalle] = error;
  }
  return errores;
}

// Cuerpo del PUT: exactamente las 16 claves, en el orden de la API, recortado y con lo que no aplica vacío.
export function armarEnvio(estado) {
  const nombres = (lista) => (Array.isArray(lista) ? lista.map(recortar) : []);
  return {
    trabajaBancos: estado.trabajaBancos,
    bancos: estado.trabajaBancos === true ? nombres(estado.bancos) : [],
    trabajaFinancieras: estado.trabajaFinancieras,
    financieras: estado.trabajaFinancieras === true ? nombres(estado.financieras) : [],
    tiposCuota: estado.tiposCuota,
    garantia: estado.garantia,
    garantiaDetalle: estado.garantia === null ? null : detalleOVacio(estado.garantiaDetalle),
    recibeUsados: estado.recibeUsados,
    usadosDetalle: estado.recibeUsados === true ? detalleOVacio(estado.usadosDetalle) : null,
    aceptaTarjetas: estado.aceptaTarjetas,
    tarjetas: estado.aceptaTarjetas === true ? nombres(estado.tarjetas) : [],
    aceptaCheques: estado.aceptaCheques,
    cheques: estado.aceptaCheques === true ? nombres(estado.cheques) : [],
    aceptaEfectivo: estado.aceptaEfectivo,
    aceptaTransferencia: estado.aceptaTransferencia,
    aceptaDolares: estado.aceptaDolares,
  };
}

// Estado nuevo al elegir una opción de garantía: el texto es de cada opción, así que se vacía al cambiar
// y reaparece el guardado si se vuelve a la opción guardada.
export function cambiarGarantia(original, estado, valor) {
  const garantiaDetalle =
    valor === estado.garantia ? estado.garantiaDetalle : valor === original?.garantia ? original.garantiaDetalle : null;
  return { ...estado, garantia: valor, garantiaDetalle };
}

// Lo que se mandaría, con las listas ordenadas: el orden no cuenta al comparar.
function envioOrdenado(estado) {
  const envio = armarEnvio(estado);
  const orden = (lista) => [...lista].sort();
  return {
    ...envio,
    bancos: orden(envio.bancos),
    financieras: orden(envio.financieras),
    tarjetas: orden(envio.tarjetas),
    cheques: orden(envio.cheques),
  };
}

// true si lo que se mandaría difiere de lo guardado (el orden de las listas no cuenta).
export function hayCambios(original, estado) {
  return JSON.stringify(envioOrdenado(original)) !== JSON.stringify(envioOrdenado(estado));
}

// Las tres partes de la pantalla: `preguntas` son las que pueden quedar sin definir (null); `claves`, todo lo que
// la parte guarda en el envío.
export const PARTES = {
  financiacion: {
    preguntas: ["trabajaBancos", "trabajaFinancieras", "tiposCuota"],
    claves: ["trabajaBancos", "bancos", "trabajaFinancieras", "financieras", "tiposCuota"],
  },
  medios: {
    preguntas: ["aceptaTarjetas", "aceptaCheques", "aceptaEfectivo", "aceptaTransferencia", "aceptaDolares"],
    claves: ["aceptaTarjetas", "tarjetas", "aceptaCheques", "cheques", "aceptaEfectivo", "aceptaTransferencia", "aceptaDolares"],
  },
  garantia: {
    preguntas: ["garantia", "recibeUsados"],
    claves: ["garantia", "garantiaDetalle", "recibeUsados", "usadosDetalle"],
  },
};

// Parte donde se guarda un campo, o null si no es de ninguna.
export function parteDe(campo) {
  return Object.keys(PARTES).find((parte) => PARTES[parte].claves.includes(campo)) ?? null;
}

// El error tal como se ve en una parte: el de otra lleva su nombre adelante. Sin parte (servidor), sale igual en todas.
export function errorVisto(error, parteDelError, parteVista, nombreDe) {
  if (!error || !parteDelError || parteDelError === parteVista) return error;
  return `${nombreDe(parteDelError)}: ${error}`;
}

// Cuántas preguntas de la parte siguen en null.
export function sinDefinir(estado, parte) {
  return PARTES[parte].preguntas.filter((pregunta) => estado[pregunta] === null).length;
}

// { financiacion, medios, garantia }: true en las partes cuyo envío difiere de lo guardado.
export function cambiosPorParte(original, estado) {
  const antes = envioOrdenado(original);
  const ahora = envioOrdenado(estado);
  return Object.fromEntries(
    Object.entries(PARTES).map(([parte, { claves }]) => [
      parte,
      claves.some((clave) => JSON.stringify(antes[clave]) !== JSON.stringify(ahora[clave])),
    ]),
  );
}
