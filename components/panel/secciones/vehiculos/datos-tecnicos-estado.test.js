import { test } from "node:test";
import assert from "node:assert/strict";
import {
  VACIOS,
  claveVehiculo,
  estadoInicial,
  conGuardado,
  conBusqueda,
  conCambio,
  sinLoDelBoton,
  hayQueRevisar,
  hayQueGuardar,
  enlacesSeguros,
  soloCifras,
} from "./datos-tecnicos-estado.js";

const STEPWAY = { marca: "Renault", modelo: "Stepway", version: "Privilege 1.6N", anio: "2018" };
const CLAVE = claveVehiculo(STEPWAY);
const OTRA = claveVehiculo({ ...STEPWAY, version: "Intens 1.6N" });
const NULOS = { valvulas: null, airbags: null, aire: null, direccion: null };
const PROPUESTA = {
  valvulas: { valor: "16", enlaces: ["https://www.fichas.com/a"] },
  airbags: { valor: null, enlaces: [] },
  aire: { valor: "si", enlaces: ["https://otra.com/b"] },
  direccion: { valor: null, enlaces: ["https://uno.com/1", "https://dos.com/2"] },
};
const buscado = () => conBusqueda(estadoInicial(), PROPUESTA, CLAVE);
const cargado = (datos, desactualizados = false) =>
  conGuardado(estadoInicial(), { datos: { ...NULOS, ...datos }, desactualizados }, CLAVE);

test("la clave del vehículo ignora mayúsculas y espacios de más", () => {
  assert.equal(claveVehiculo({ ...STEPWAY, marca: "  renault ", version: "Privilege   1.6N" }), CLAVE);
  assert.notEqual(OTRA, CLAVE);
  assert.notEqual(claveVehiculo({ ...STEPWAY, anio: "2019" }), CLAVE);
  assert.equal(claveVehiculo({}), claveVehiculo({ marca: null }));
});

test("buscar completa los vacíos, los marca de internet y anota lo que no apareció", () => {
  const estado = buscado();
  assert.deepEqual(estado.valores, { ...VACIOS, valvulas: "16", aire: "si" });
  assert.deepEqual(estado.notas.valvulas, { deInternet: true, enlaces: ["https://www.fichas.com/a"] });
  assert.deepEqual(estado.notas.airbags, { deInternet: false, enlaces: [] });
  assert.equal(estado.notas.direccion.enlaces.length, 2);
});

test("buscar no pisa lo que ya estaba escrito y no muta el estado anterior", () => {
  const escrito = conCambio(estadoInicial(), "valvulas", "8");
  const estado = conBusqueda(escrito, PROPUESTA, CLAVE);
  assert.equal(estado.valores.valvulas, "8");
  assert.equal(estado.notas.valvulas, undefined);
  assert.equal(estado.valores.aire, "si");
  assert.deepEqual(escrito.valores, { ...VACIOS, valvulas: "8" });
});

test("una respuesta sin algún campo lo toma como no encontrado", () => {
  const estado = conBusqueda(estadoInicial(), {}, CLAVE);
  assert.deepEqual(estado.valores, VACIOS);
  assert.deepEqual(estado.notas.aire, { deInternet: false, enlaces: [] });
});

test("corregir a mano saca la marca de internet", () => {
  const estado = conCambio(buscado(), "valvulas", "8");
  assert.equal(estado.valores.valvulas, "8");
  assert.equal(estado.notas.valvulas, undefined);
  assert.equal(estado.notas.aire.deInternet, true);
});

test("al cambiar el vehículo se vacía solo lo que completó el botón", () => {
  const estado = sinLoDelBoton(conBusqueda(conCambio(estadoInicial(), "airbags", "2"), PROPUESTA, CLAVE), OTRA);
  assert.deepEqual(estado.valores, { ...VACIOS, airbags: "2" });
  assert.deepEqual(estado.notas, {});
  assert.equal(hayQueRevisar(estado, OTRA), true);
});

test("sin cambio de vehículo, o sin búsqueda, no se vacía nada", () => {
  const estado = buscado();
  assert.equal(sinLoDelBoton(estado, CLAVE), estado);
  const escrito = conCambio(estadoInicial(), "airbags", "2");
  assert.equal(sinLoDelBoton(escrito, OTRA), escrito);
  assert.equal(hayQueRevisar(escrito, OTRA), false);
});

test("lo completado por el botón, sin nada escrito, no pide revisión al cambiar el vehículo", () => {
  assert.equal(hayQueRevisar(sinLoDelBoton(buscado(), OTRA), OTRA), false);
});

test("sin nada escrito al cambiar el vehículo, lo que se escriba después no pide revisión", () => {
  const estado = conCambio(sinLoDelBoton(buscado(), OTRA), "valvulas", "8");
  assert.equal(hayQueRevisar(estado, OTRA), false);
});

test("lo guardado se carga como texto y pide revisión si cambia el vehículo", () => {
  const estado = cargado({ valvulas: "16" });
  assert.deepEqual(estado.valores, { ...VACIOS, valvulas: "16" });
  assert.equal(hayQueRevisar(estado, CLAVE), false);
  assert.equal(hayQueRevisar(estado, OTRA), true);
  assert.equal(hayQueRevisar(cargado({}), OTRA), false);
});

test("lo guardado sigue pidiendo revisión después de buscar para otro vehículo", () => {
  const estado = conBusqueda(cargado({ valvulas: "16" }), PROPUESTA, OTRA);
  assert.equal(hayQueRevisar(estado, OTRA), true);
});

test("lo desactualizado pide revisión y se vuelve a guardar", () => {
  const estado = cargado({ valvulas: "16" }, true);
  assert.equal(hayQueRevisar(estado, CLAVE), true);
  assert.equal(hayQueGuardar(estado, CLAVE), true);
});

test("guarda solo si cambiaron los datos o el vehículo de unos datos guardados", () => {
  assert.equal(hayQueGuardar(estadoInicial(), CLAVE), false);
  const estado = cargado({ valvulas: "16" });
  assert.equal(hayQueGuardar(estado, CLAVE), false);
  assert.equal(hayQueGuardar(estado, OTRA), true);
  assert.equal(hayQueGuardar(conCambio(estado, "valvulas", ""), CLAVE), true);
  assert.equal(hayQueGuardar(buscado(), CLAVE), true);
});

test("los enlaces son solo http o https, sin repetir, con el nombre del sitio", () => {
  const entrada = ["https://www.fichas.com/a", "javascript:alert(1)", "no es una dirección", "http://otra.com/b", "https://www.fichas.com/a"];
  assert.deepEqual(enlacesSeguros(entrada), [
    { url: "https://www.fichas.com/a", sitio: "fichas.com" },
    { url: "http://otra.com/b", sitio: "otra.com" },
  ]);
  assert.deepEqual(enlacesSeguros(undefined), []);
});

test("válvulas y airbags aceptan solo hasta dos cifras", () => {
  assert.equal(soloCifras("1a6"), "16");
  assert.equal(soloCifras("-4.5"), "45");
  assert.equal(soloCifras("123"), "12");
});
