// Los datos técnicos del formulario de vehículos, sin pantalla ni red.
// Cada función devuelve un estado nuevo. `buscadoPara` es el vehículo de lo que completó el botón;
// `confirmadoPara`, el de lo que estaba guardado o ya escrito cuando se buscó.

export const CAMPOS = Object.freeze(["valvulas", "airbags", "aire", "direccion"]);
export const VACIOS = Object.freeze({ valvulas: "", airbags: "", aire: "", direccion: "" });

const normal = (texto) => String(texto ?? "").trim().replace(/\s+/g, " ").toLowerCase();

export const claveVehiculo = ({ marca, modelo, version, anio }) => JSON.stringify([marca, modelo, version, anio].map(normal));

export const soloCifras = (texto) => String(texto).replace(/\D/g, "").slice(0, 2);

export const estadoInicial = () => ({
  valores: VACIOS,
  notas: {},
  guardados: VACIOS,
  desactualizados: false,
  buscadoPara: null,
  confirmadoPara: null,
});

const hayEscritos = ({ valores, notas }) => CAMPOS.some((c) => valores[c] !== "" && !notas[c]?.deInternet);

export function conGuardado(estado, { datos, desactualizados }, clave) {
  const valores = Object.fromEntries(CAMPOS.map((c) => [c, datos[c] === null || datos[c] === undefined ? "" : String(datos[c])]));
  const nuevo = { ...estado, valores, guardados: valores, desactualizados, notas: {} };
  return { ...nuevo, confirmadoPara: hayEscritos(nuevo) ? clave : null };
}

// Completa solo los casilleros vacíos y anota, en cada uno, qué pasó.
export function conBusqueda(estado, propuesta, clave) {
  const vacios = CAMPOS.filter((c) => estado.valores[c] === "");
  const hallados = vacios.map((c) => [c, propuesta[c]?.valor ?? "", propuesta[c]?.enlaces ?? []]);
  return {
    ...estado,
    valores: { ...estado.valores, ...Object.fromEntries(hallados.map(([c, valor]) => [c, String(valor)])) },
    notas: { ...estado.notas, ...Object.fromEntries(hallados.map(([c, valor, enlaces]) => [c, { deInternet: valor !== "", enlaces }])) },
    buscadoPara: clave,
    confirmadoPara: estado.confirmadoPara ?? clave,
  };
}

export function conCambio(estado, campo, valor) {
  const notas = Object.fromEntries(Object.entries(estado.notas).filter(([c]) => c !== campo));
  return { ...estado, valores: { ...estado.valores, [campo]: valor }, notas };
}

// Lo encontrado vale solo para el vehículo buscado. Devuelve el mismo estado si no hay nada que sacar.
export function sinLoDelBoton(estado, clave) {
  if (estado.buscadoPara === null || estado.buscadoPara === clave) return estado;
  const valores = Object.fromEntries(CAMPOS.map((c) => [c, estado.notas[c]?.deInternet ? "" : estado.valores[c]]));
  const nuevo = { ...estado, valores, notas: {}, buscadoPara: null };
  return hayEscritos(nuevo) ? nuevo : { ...nuevo, confirmadoPara: null };
}

const cambioElVehiculo = ({ confirmadoPara }, clave) => confirmadoPara !== null && confirmadoPara !== clave;

export const hayQueRevisar = (estado, clave) => hayEscritos(estado) && (estado.desactualizados || cambioElVehiculo(estado, clave));

// Guardar el formulario vuelve a dar por buenos los datos de un vehículo que cambió.
export function hayQueGuardar(estado, clave) {
  if (CAMPOS.some((c) => estado.valores[c] !== estado.guardados[c])) return true;
  return estado.desactualizados || cambioElVehiculo(estado, clave);
}

const sitioDe = (url) => {
  try {
    const { protocol, hostname } = new URL(url);
    return ["http:", "https:"].includes(protocol) ? hostname.replace(/^www\./, "") : null;
  } catch {
    return null; // no es una dirección: no se muestra
  }
};

export const enlacesSeguros = (enlaces = []) =>
  [...new Set(enlaces)].map((url) => ({ url, sitio: sitioDe(url) })).filter((enlace) => enlace.sitio);
