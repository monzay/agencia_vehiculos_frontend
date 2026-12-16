// Datos inventados para simular el backend en e2e/modales-que-entran.spec.mjs.
// Ninguno sale de la base: las formas están copiadas de lo que devuelve la API.
import { sobre } from "./modales-apoyo.mjs";

// La misma declaración que usa el backend: no se copia, para que no se desincronice.
const { CATALOGO } = await import(new URL("../../../backend/src/lib/documentos-catalogo.js", import.meta.url).href);
const AHORA = "2026-12-10T15:00:00.000Z";
const ADMIN = { id: 1, nombre: "Admin E2E" };

const TITULAR = {
  id: 7001, nombre: "Persona", apellido: "Simulada", dni: "30111222", telefono: "3884000111",
  email: "persona@e2e.test", canal: "whatsapp", cuit: "20301112229", domicilio: "Calle Falsa 123",
  localidad: "San Salvador de Jujuy", provincia: "Jujuy", cbu: null, aliasCbu: null, bancoCbu: null,
  contactoAlternativo: { telefono: "3884000222", vinculo: "padre_madre" },
};

const documento = (id, tipo, tenencia, datos = {}) => ({
  id, tipo, label: CATALOGO[tipo].label, tenencia, imagenes: [], fechaCarga: AHORA, cargadoPor: ADMIN,
  ubicacionFisica: "Carpeta del legajo", fechaVencimiento: null, vencido: false, datos,
  observaciones: "Sin enmiendas.", diferencias: [],
});

const PASOS_SIN_HACER = [
  { id: "papeles", label: "Papeles", hecho: false, accion: "papeles" },
  { id: "boleto", label: "Boleto cargado", hecho: true, accion: "cargar_contrato" },
  { id: "firma", label: "Boleto firmado", hecho: false, accion: "firmar" },
  { id: "vendido", label: "Vendido", hecho: false, accion: "vender" },
];

const PASOS_DE_CIERRE = ["cobrado", "entregado", "transferido"].map((id) => ({
  id, label: id, hecho: false, accion: id,
}));

const BASE_INGRESO = {
  sesionId: null, conUsado: true, fotos: [], titular: TITULAR, estadoDesde: AHORA, publicado: null,
  consignacionId: null, recibidoPor: ADMIN, recibido: AHORA, notas: "Buen estado", creado: AHORA,
  actualizado: AHORA, financiacion: null, sena: null, beneficios: null, hitos: {}, fotoEntrega: null,
  preparacion: null, contratoFirmado: false,
  vehiculo: {
    dominio: "AC384KD", marca: "Volkswagen", modelo: "Gol Trend", anio: 2018, motor: "CFZ458712",
    chasis: "9BWAB45U8JT045871", origen: "importado", kmRecepcion: 12000,
  },
  autoInteres: {
    ref: "E2E1", marca: "Marca E2E", modelo: "Modelo E2E1", anio: 2019, dominio: "AA111BB", motor: "M1", chasis: "C1",
    precio: 12500000, precioContado: null,
  },
  papeles: { cargados: 3, faltantes: ["formulario_08"], vencidos: [], conDiferencias: [], originales: ["titulo", "cedula_verde"], sinOriginal: [] },
  documentos: [
    documento(1, "titulo", "original", { dominio: "AC384KD", marca: "Volkswagen", modelo: "Gol Trend", anio: 2018, titular: "Persona Simulada" }),
    documento(2, "cedula_verde", "original", { dominio: "AC384KD", titular: "Persona Simulada" }),
    documento(3, "dni_titular", "copia"),
  ],
};

const CONTRATO_PARTE_DE_PAGO = {
  id: 36, precio: 6000000, firmado: null, snapshot: null,
  permuta: { ref: "E2E1", marca: "Marca E2E", modelo: "Modelo E2E1", anio: 2019, kms: 45000, dominio: "AA111BB", motor: "M1", chasis: "C1", valor: 12500000, vendido: false },
  pago: { pagador: "cliente", monto: 4500000, sena: 0, senaFecha: null, forma: "transferencia", enActo: 2000000, saldo: 2500000, saldoFecha: "2027-01-20" },
  entrega: "2026-12-20T13:00:00.000Z",
  transferencia: { dias: 30, vence: "2027-01-20T13:00:00.000Z", gastosACargo: "agencia" },
  estadoUnidad: "Buen estado general. ".repeat(6), condiciones: "Dos juegos de llaves y manual. ".repeat(4),
  jurisdiccion: "Tribunales ordinarios de San Salvador de Jujuy",
};

export const PARTE_DE_PAGO = {
  ...BASE_INGRESO, id: 901, modalidad: "permuta", estado: "recepcion",
  parteDePago: { vehiculo: "Gol Trend 2018", valor: 6000000, efectivo: 2000000 },
  contrato: CONTRATO_PARTE_DE_PAGO,
  seguimiento: { pasos: PASOS_SIN_HACER, proximo: "papeles" },
};

export const PARTE_DE_PAGO_VENDIDA = {
  ...PARTE_DE_PAGO, id: 902, estado: "vendido", contratoFirmado: true,
  contrato: { ...CONTRATO_PARTE_DE_PAGO, firmado: AHORA, permuta: { ...CONTRATO_PARTE_DE_PAGO.permuta, vendido: true } },
  seguimiento: { pasos: PASOS_DE_CIERRE, proximo: "cobrado" },
};

const CONSIGNACION = {
  ...BASE_INGRESO, id: 903, modalidad: "consignacion", estado: "recepcion", parteDePago: null, contrato: null,
  autoInteres: null, requisitosContrato: null, seguimiento: { pasos: PASOS_SIN_HACER, proximo: "papeles" },
};
export const CONSIGNACION_PUBLICADA = { ...CONSIGNACION, id: 904, estado: "publicado", publicado: AHORA, contrato: null };

const LEGAJOS = [PARTE_DE_PAGO, PARTE_DE_PAGO_VENDIDA, CONSIGNACION, CONSIGNACION_PUBLICADA];

// La lista trae el resumen: sin los papeles ni el boleto, que vienen en el detalle.
const resumenDe = (i) => Object.fromEntries(Object.entries(i).filter(([clave]) => !["documentos", "contrato"].includes(clave)));
const pagina = (items) => sobre({ items, hayMas: false, total: items.length });

const ingresosDe = (url) => {
  const modalidad = url.searchParams.get("modalidad");
  return pagina(LEGAJOS.filter((i) => i.modalidad === modalidad).map(resumenDe));
};

export const API_LEGAJOS = {
  "/api/ingresos": ingresosDe,
  "/api/ingresos/catalogo": sobre(CATALOGO),
  ...Object.fromEntries(LEGAJOS.map((i) => [`/api/ingresos/${i.id}`, sobre(i)])),
};

const SENA = {
  id: 501, estado: "vigente", monto: 500000, formaPago: "efectivo", vence: "2027-01-15", notas: "Reserva simulada",
  cliente: { nombre: "Persona", apellido: "Simulada", dni: "30111222" },
  auto: { ref: "E2E1", marca: "Marca E2E", modelo: "Modelo E2E1", anio: 2019, deConsignacion: false },
};
export const API_SENAS = { "/api/senas": pagina([SENA]) };

const FINANCIACION = {
  id: 601, nombre: "Persona Simulada", telefono: "3884000111", telefonoAlt: "", dni: "30111222", email: "persona@e2e.test",
  cantidadCuotas: 12, precioCuota: 250000, diaPago: 10, montoTotal: 3000000, cuotasPagadas: 2, montoPagado: 500000,
  saldo: 2500000, completada: false, proximaCuota: { numero: 3, vencimiento: "2027-01-10" }, fechaFin: "2027-10-10",
  creado: AHORA, actualizado: AHORA, avisosBaja: null, proximoAviso: null, respuestas: [], ingresoId: null,
  cronograma: Array.from({ length: 12 }, (_, i) => ({ numero: i + 1, vencimiento: `2027-${String(i + 1).padStart(2, "0")}-10`, monto: 250000, pagado: i < 2 })),
};
export const API_FINANCIACIONES = { "/api/financiaciones": pagina([FINANCIACION]) };

const ASESOR = {
  id: 12, nombre: "Asesor Simulado", slug: "asesor-simulado", telefono: "3884000333", telegramId: "", email: "asesor@e2e.test",
  activo: true, recibeConsultas: true, leadsActivos: 0, usuarioId: 5, tieneCuenta: true, cuentaActiva: true, esAdmin: false,
  creado: AHORA, actualizado: AHORA,
};
export const API_ASESORES = { "/api/asesores": sobre([ASESOR]) };

const CONSULTA = {
  sesionId: 3001, nombre: "Persona Simulada", hora: AHORA, clasif: "CALIENTE", atendido: null, avance: null,
  vehiculo: { marca: "Marca E2E", modelo: "Modelo E2E1", anio: 2019 }, asesor: "Asesor Simulado", whatsapp: "5493884000111", puntos: 80,
};
export const RESPUESTAS = Array.from({ length: 24 }, (_, i) => ({ pregunta: `Pregunta ${i + 1}`, respuesta: `Respuesta ${i + 1}` }));
export const ULTIMA_RESPUESTA = "Respuesta 24";

export const API_CONSULTAS = {
  "/api/consultas": pagina([CONSULTA]),
  "/api/consultas/3001": sobre({ chat: [], botPausado: false, respuestas: RESPUESTAS }),
  "/api/ingresos/precarga/3001": sobre({
    sesionId: 3001, titulo: "Marca E2E Modelo E2E1", cliente: { nombre: "Persona", apellido: "Simulada", dni: "30111222", telefono: "3884000111" },
    auto: { ref: "E2E1", marca: "Marca E2E", modelo: "Modelo E2E1", anio: 2019, puedeSenar: true, puedeVender: true }, usado: null,
  }),
};
