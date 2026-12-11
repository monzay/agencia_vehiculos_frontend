import { Car, Bike, Truck, Tractor, Caravan, createLucideIcon } from "lucide-react";

// Íconos propios (lucide no trae estos): trazo de 24x24 al estilo lucide,
// de línea y sin relleno, legibles a 16-18px.
const PickUp = createLucideIcon("PickUp", [
  ["path", { d: "M4.5 17H2v-4h9V7h4.5l3.5 5h2a1 1 0 0 1 1 1v4h-1.5", key: "carroceria" }],
  ["path", { d: "M8.5 17h6", key: "piso" }],
  ["path", { d: "M14 7v5h5", key: "ventana" }],
  ["circle", { cx: "6.5", cy: "17", r: "2", key: "rueda1" }],
  ["circle", { cx: "16.5", cy: "17", r: "2", key: "rueda2" }],
]);

// Furgón: caja alta y cabina corta adelante.
const Furgon = createLucideIcon("Furgon", [
  ["path", { d: "M4.5 17H2V5h13v12h-4.5", key: "caja" }],
  ["path", { d: "M15 9h3.5l3.5 4v4h-1.5", key: "cabina" }],
  ["path", { d: "M8.5 17h2", key: "piso" }],
  ["circle", { cx: "6.5", cy: "17", r: "2", key: "rueda1" }],
  ["circle", { cx: "17.5", cy: "17", r: "2", key: "rueda2" }],
]);

// Cuatriciclo visto de costado: manubrio, cuerpo chico y dos ruedas grandes.
const Cuatriciclo = createLucideIcon("Cuatriciclo", [
  ["path", { d: "M14 6h3l1 4", key: "manubrio" }],
  ["path", { d: "M6 12V9h8l1 3", key: "cuerpo" }],
  ["path", { d: "M9.5 17h5", key: "piso" }],
  ["circle", { cx: "6", cy: "16", r: "3.5", key: "rueda1" }],
  ["circle", { cx: "18", cy: "16", r: "3.5", key: "rueda2" }],
]);

// Los tipos de vehículo, en las palabras que usa el cliente. Los mismos valores
// que valida el backend (lib/tipos-vehiculo.js), en el mismo orden. Camioneta
// incluye SUV y pick-ups; utilitario, los furgones.
export const TIPOS_VEHICULO = [
  { valor: "auto", label: "Auto", plural: "Autos", icono: Car },
  { valor: "camioneta", label: "Camioneta", plural: "Camionetas", icono: PickUp },
  { valor: "utilitario", label: "Utilitario", plural: "Utilitarios", icono: Furgon },
  { valor: "camion", label: "Camión", plural: "Camiones", icono: Truck },
  { valor: "moto", label: "Moto", plural: "Motos", icono: Bike },
  { valor: "cuatri", label: "Cuatriciclo / UTV", plural: "Cuatriciclos / UTV", icono: Cuatriciclo },
  { valor: "maquinaria", label: "Maquinaria agrícola", plural: "Maquinaria agrícola", icono: Tractor },
  { valor: "rodante", label: "Casa rodante", plural: "Casas rodantes", icono: Caravan },
];

// Un valor desconocido se muestra como auto, igual que lo guarda el backend.
export const tipoVehiculo = (valor) => TIPOS_VEHICULO.find((t) => t.valor === valor) ?? TIPOS_VEHICULO[0];

const SUBTITULOS_CATALOGO = {
  todos: "disponibles.",
  auto: "en autos.",
  camioneta: "en camionetas.",
  utilitario: "en utilitarios.",
  camion: "en camiones.",
  moto: "en motos.",
  cuatri: "en cuatriciclos y UTV.",
  maquinaria: "en maquinaria agrícola.",
  rodante: "en casas rodantes.",
};

export const subtituloCatalogo = (valor) => SUBTITULOS_CATALOGO[valor] ?? SUBTITULOS_CATALOGO.todos;

// Opciones del filtro del catálogo: "Todos" y solo los tipos que tienen algún
// vehículo, en el orden de TIPOS_VEHICULO. Sin tipo o desconocido cuenta como auto.
export function tiposDelFiltro(vehiculos) {
  const presentes = new Set((vehiculos ?? []).map((v) => tipoVehiculo(v.tipo).valor));
  return [
    { value: "todos", label: "Todos" },
    ...TIPOS_VEHICULO.filter((t) => presentes.has(t.valor)).map((t) => ({
      value: t.valor,
      label: t.plural,
      icon: t.icono,
    })),
  ];
}
