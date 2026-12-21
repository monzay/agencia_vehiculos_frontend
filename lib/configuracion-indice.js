// Índice de Configuración: los grupos, las partes y el renglón de estado de cada una.

export const GRUPOS = [
  {
    id: "agencia",
    etiqueta: "La agencia",
    partes: [
      { id: "ubicacion", etiqueta: "Ubicación" },
      { id: "horarios", etiqueta: "Horarios de atención" },
    ],
  },
  {
    id: "condiciones",
    etiqueta: "Condiciones de venta",
    partes: [
      { id: "financiacion", etiqueta: "Financiación" },
      { id: "medios", etiqueta: "Medios de pago" },
      { id: "garantia", etiqueta: "Garantía y usados" },
    ],
  },
  {
    id: "consultas",
    etiqueta: "Consultas",
    partes: [
      { id: "reparto", etiqueta: "Reparto entre asesores" },
      { id: "chat-web", etiqueta: "Chat web" },
      { id: "credito", etiqueta: "Crédito y privacidad" },
    ],
  },
  {
    id: "cuenta",
    etiqueta: "Cuenta",
    partes: [{ id: "mis-datos", etiqueta: "Mis datos" }],
  },
];

export const PARTES = GRUPOS.flatMap((grupo) => grupo.partes);

const textoSinDefinir = (cantidad) => (cantidad === 1 ? "1 dato sin definir" : `${cantidad} datos sin definir`);

// Renglón de la parte. Prioridad: cambios sin guardar, error de carga, cargando, sin definir, resumen.
export function lineaDeEstado({ sucio, error, cargando, sinDefinir, resumen }) {
  if (sucio) return "Cambios sin guardar";
  if (error) return "No se pudo cargar";
  if (cargando) return "Cargando…";
  if (sinDefinir > 0) return textoSinDefinir(sinDefinir);
  return resumen;
}

function igualProfundo(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const clavesA = Object.keys(a);
  if (clavesA.length !== Object.keys(b).length) return false;
  return clavesA.every((clave) => Object.hasOwn(b, clave) && igualProfundo(a[clave], b[clave]));
}

// Cuando el panel recarga sus datos: el borrador con cambios se conserva, y el que no los tiene toma lo nuevo.
export function reconciliar({ borrador, anterior, nuevo }) {
  return igualProfundo(borrador, anterior) ? nuevo : borrador;
}
