import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SECCIONES_DELEGABLES,
  SECCIONES_INFO,
  BASE_ASESOR,
  puedeVer,
  puedeGestionarVehiculos,
  seccionTrasCambio,
  seccionesParaEnviar,
  etiquetasDeAsesor,
  destinoPermitido,
  estadoDeSesionParaSubir,
} from "./permisos.js";

const admin = { rol: "admin", secciones: [...SECCIONES_DELEGABLES] };
const asesor = (secciones = []) => ({ rol: "asesor", secciones });
const MENU = ["resumen", "consultas", "tramites", "clientes", "financiacion", "senas", "documentos", "vehiculos", "contabilidad", "asesores", "entregas", "configuracion"];
const menuDe = (permisos) => MENU.filter((id) => puedeVer(permisos, id));

test("el catálogo tiene las ocho secciones delegables en orden", () => {
  assert.deepEqual(SECCIONES_DELEGABLES, ["tramites", "clientes", "financiacion", "senas", "documentos", "contabilidad", "entregas", "vehiculos"]);
});

test("cada casilla tiene su explicación", () => {
  assert.deepEqual(SECCIONES_INFO, {
    tramites: { etiqueta: "Trámites", descripcion: "Crear señas, ventas, compras y consignaciones" },
    clientes: { etiqueta: "Clientes", descripcion: "Ver todos los clientes y sus datos" },
    financiacion: { etiqueta: "Financiación", descripcion: "Ver las financiaciones y marcar cuotas pagadas" },
    senas: { etiqueta: "Señas", descripcion: "Ver, editar y cancelar señas" },
    documentos: { etiqueta: "Documentos", descripcion: "Legajos, contratos, boletos y DNI de los clientes" },
    contabilidad: { etiqueta: "Contabilidad", descripcion: "Ver la contabilidad de la agencia" },
    entregas: { etiqueta: "Entregas", descripcion: "Subir y borrar las fotos de entregas del sitio" },
    vehiculos: { etiqueta: "Vehículos", descripcion: "Cargar, editar, vender y borrar vehículos" },
  });
});

test("la base del asesor es resumen, consultas, vehículos y asesores", () => {
  assert.deepEqual(BASE_ASESOR, ["resumen", "consultas", "vehiculos", "asesores"]);
});

test("el admin ve todo el menú, configuración incluida", () => {
  assert.deepEqual(menuDe(admin), MENU);
});

test("menú de un asesor con entregas: base más entregas, sin trámites ni configuración", () => {
  assert.deepEqual(menuDe(asesor(["entregas"])), ["resumen", "consultas", "vehiculos", "asesores", "entregas"]);
});

test("un asesor sin secciones ve el mismo menú que hoy", () => {
  assert.deepEqual(menuDe(asesor([])), ["resumen", "consultas", "vehiculos", "asesores"]);
});

test("configuración nunca se ve siendo asesor, ni con secciones raras", () => {
  assert.equal(puedeVer(asesor(["configuracion", "asesores"]), "configuracion"), false);
});

test("mientras los permisos cargan no se ve nada", () => {
  assert.equal(puedeVer(null, "resumen"), false);
});

test("vehículos sin la sección no muestra los botones de gestión", () => {
  assert.equal(puedeGestionarVehiculos(asesor(["entregas"])), false);
  assert.equal(puedeGestionarVehiculos(null), false);
});

test("vehículos con la sección o siendo admin muestra los botones de gestión", () => {
  assert.equal(puedeGestionarVehiculos(asesor(["vehiculos"])), true);
  assert.equal(puedeGestionarVehiculos(admin), true);
});

test("si le sacan la sección que tenía abierta pasa a resumen", () => {
  assert.equal(seccionTrasCambio("entregas", asesor([])), "resumen");
});

test("si conserva la sección que tenía abierta se queda en ella", () => {
  assert.equal(seccionTrasCambio("entregas", asesor(["entregas"])), "entregas");
});

test("marcar entregas y señas envía senas y entregas en el orden de la lista", () => {
  assert.deepEqual(seccionesParaEnviar(["entregas", "senas"]), ["senas", "entregas"]);
});

test("al enviar se descartan repetidos y valores ajenos", () => {
  assert.deepEqual(seccionesParaEnviar(["senas", "senas", "configuracion", "asesores"]), ["senas"]);
});

test("un asesor con entregas y señas muestra las dos etiquetas", () => {
  assert.deepEqual(etiquetasDeAsesor(["entregas", "senas"]), ["Señas", "Entregas"]);
});

test("un asesor sin secciones muestra solo lo básico", () => {
  assert.deepEqual(etiquetasDeAsesor([]), ["Solo lo básico"]);
  assert.deepEqual(etiquetasDeAsesor(undefined), ["Solo lo básico"]);
});

test("un asesor con entregas puede subir fotos al catálogo", () => {
  assert.equal(destinoPermitido(asesor(["entregas"]), "catalogo"), true);
});

test("un asesor con entregas no puede subir documentos", () => {
  assert.equal(destinoPermitido(asesor(["entregas"]), "documentos"), false);
});

test("un asesor sin secciones no puede subir nada", () => {
  for (const destino of ["catalogo", "documentos", "listas"]) assert.equal(destinoPermitido(asesor([]), destino), false);
  assert.equal(destinoPermitido(null, "catalogo"), false);
});

test("el admin puede subir a cualquier destino", () => {
  for (const destino of ["catalogo", "documentos", "listas"]) assert.equal(destinoPermitido(admin, destino), true);
});

test("trámites o documentos habilitan subir documentos, vehículos habilita las listas", () => {
  assert.equal(destinoPermitido(asesor(["tramites"]), "documentos"), true);
  assert.equal(destinoPermitido(asesor(["documentos"]), "catalogo"), true);
  assert.equal(destinoPermitido(asesor(["vehiculos"]), "listas"), true);
  assert.equal(destinoPermitido(asesor(["documentos"]), "listas"), false);
});

test("un destino desconocido no se permite ni al asesor con todo", () => {
  assert.equal(destinoPermitido(asesor([...SECCIONES_DELEGABLES]), "otro"), false);
});

test("sin sesión recibe 401: sin token", () => {
  assert.equal(estadoDeSesionParaSubir({ tieneBearer: false, statusMias: null }), 401);
});

test("sin sesión recibe 401: token vencido que el backend rechaza", () => {
  assert.equal(estadoDeSesionParaSubir({ tieneBearer: true, statusMias: 401 }), 401);
});

test("si el backend falla por otra causa la subida recibe 403", () => {
  assert.equal(estadoDeSesionParaSubir({ tieneBearer: true, statusMias: 500 }), 403);
  assert.equal(estadoDeSesionParaSubir({ tieneBearer: true, statusMias: null }), 403);
});

test("con sesión válida no hay error de sesión", () => {
  assert.equal(estadoDeSesionParaSubir({ tieneBearer: true, statusMias: 200 }), null);
});
