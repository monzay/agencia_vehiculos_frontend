// Permisos del panel por sección. Puro: la respuesta de GET /api/permisos/mias
// ({ rol, secciones }) se pasa como `permisos`; null = todavía cargando.

export const SECCIONES_DELEGABLES = ["tramites", "clientes", "financiacion", "senas", "documentos", "contabilidad", "entregas", "vehiculos"];

export const SECCIONES_INFO = {
  tramites: { etiqueta: "Trámites", descripcion: "Crear señas, ventas, compras y consignaciones" },
  clientes: { etiqueta: "Clientes", descripcion: "Ver todos los clientes y sus datos" },
  financiacion: { etiqueta: "Financiación", descripcion: "Ver las financiaciones y marcar cuotas pagadas" },
  senas: { etiqueta: "Señas", descripcion: "Ver, editar y cancelar señas" },
  documentos: { etiqueta: "Documentos", descripcion: "Legajos, contratos, boletos y DNI de los clientes" },
  contabilidad: { etiqueta: "Contabilidad", descripcion: "Ver la contabilidad de la agencia" },
  entregas: { etiqueta: "Entregas", descripcion: "Subir y borrar las fotos de entregas del sitio" },
  vehiculos: { etiqueta: "Vehículos", descripcion: "Cargar, editar, vender y borrar vehículos" },
};

export const BASE_ASESOR = ["resumen", "consultas", "vehiculos", "asesores"];

// Lo que ni el admin delega: lo ve solo el admin.
const SOLO_ADMIN = ["configuracion"];

// Qué secciones habilitan cada destino de subida a Blob.
const SECCIONES_POR_DESTINO = {
  catalogo: ["vehiculos", "entregas", "documentos"],
  documentos: ["documentos", "tramites"],
  listas: ["vehiculos"],
};

const esAdmin = (permisos) => permisos?.rol === "admin";
const seccionesDe = (permisos) => (Array.isArray(permisos?.secciones) ? permisos.secciones : []);

export function puedeVer(permisos, idSeccion) {
  if (!permisos) return false;
  if (esAdmin(permisos)) return true;
  if (SOLO_ADMIN.includes(idSeccion)) return false;
  return BASE_ASESOR.includes(idSeccion) || (SECCIONES_DELEGABLES.includes(idSeccion) && seccionesDe(permisos).includes(idSeccion));
}

export function puedeGestionarVehiculos(permisos) {
  return esAdmin(permisos) || seccionesDe(permisos).includes("vehiculos");
}

export function seccionTrasCambio(seccionPedida, permisos) {
  return puedeVer(permisos, seccionPedida) ? seccionPedida : "resumen";
}

export function seccionesParaEnviar(marcadas) {
  const elegidas = new Set(marcadas ?? []);
  return SECCIONES_DELEGABLES.filter((id) => elegidas.has(id));
}

export function etiquetasDeAsesor(secciones, cargaFallida = false) {
  if (cargaFallida) return ["No se pudo cargar"];
  const tiene = new Set(secciones ?? []);
  const etiquetas = SECCIONES_DELEGABLES.filter((id) => tiene.has(id)).map((id) => SECCIONES_INFO[id].etiqueta);
  return etiquetas.length ? etiquetas : ["Solo lo básico"];
}

export function destinoPermitido(permisos, destino) {
  if (!permisos) return false;
  const habilitan = SECCIONES_POR_DESTINO[destino];
  if (!habilitan) return false;
  if (esAdmin(permisos)) return true;
  return habilitan.some((id) => seccionesDe(permisos).includes(id));
}

// Decide el error de sesión de la subida a partir de la respuesta de
// /api/permisos/mias: 401 sin sesión válida, 403 si el backend falló, null si sigue.
export function estadoDeSesionParaSubir({ tieneBearer, statusMias }) {
  if (!tieneBearer || statusMias === 401) return 401;
  return statusMias === 200 ? null : 403;
}

// Permisos con los que decide el panel: si GET /api/permisos/mias falló o tarda,
// manda el rol de la sesión (el admin nunca ve el menú achicado).
export function permisosVigentes(permisos, usuario) {
  return permisos ?? { rol: usuario?.rol ?? "asesor", secciones: [] };
}

// Sección a la que saltar tras crear una operación; null = el usuario no la ve, se queda donde está.
export function destinoTrasCrear(permisos, destino) {
  return puedeVer(permisos, destino) ? destino : null;
}

// Una respuesta pedida para `usuarioIdPedido` solo vale si ese asesor sigue abierto.
export function esRespuestaVigente(usuarioIdPedido, usuarioIdAbierto) {
  return usuarioIdPedido != null && usuarioIdPedido === usuarioIdAbierto;
}

// Secciones a guardar de un asesor (null = no se toca). `estado`: "cargando" | "listo" | "fallo".
// Si no se pudieron leer nunca se guardan: se pisarían las que tiene.
export function seccionesAGuardar({ tieneCuenta, estado, marcadas, originales }) {
  if (!tieneCuenta || estado !== "listo") return null;
  const aEnviar = seccionesParaEnviar(marcadas);
  return aEnviar.join() === seccionesParaEnviar(originales).join() ? null : aEnviar;
}
