import { test } from "node:test";
import assert from "node:assert/strict";
import { TIPOS_VEHICULO, tipoVehiculo, subtituloCatalogo, tiposDelFiltro } from "./tipos-vehiculo.js";

const VALORES = ["auto", "camioneta", "utilitario", "camion", "moto", "cuatri", "maquinaria", "rodante"];

test("los tipos del front son los ocho, con singular y plural", () => {
  assert.deepEqual(TIPOS_VEHICULO.map((t) => t.valor), VALORES);
  assert.deepEqual(
    TIPOS_VEHICULO.map((t) => [t.label, t.plural]),
    [
      ["Auto", "Autos"],
      ["Camioneta", "Camionetas"],
      ["Utilitario", "Utilitarios"],
      ["Camión", "Camiones"],
      ["Moto", "Motos"],
      ["Cuatriciclo / UTV", "Cuatriciclos / UTV"],
      ["Maquinaria agrícola", "Maquinaria agrícola"],
      ["Casa rodante", "Casas rodantes"],
    ]
  );
});

test("cada tipo tiene subtítulo del catálogo", () => {
  for (const valor of [...VALORES, "todos"]) {
    const texto = subtituloCatalogo(valor);
    assert.equal(typeof texto, "string");
    assert.ok(texto.length > 0, `sin subtítulo para ${valor}`);
  }
  assert.equal(subtituloCatalogo("todos"), "disponibles.");
  assert.equal(subtituloCatalogo("cuatri"), "en cuatriciclos y UTV.");
  assert.equal(subtituloCatalogo("desconocido"), subtituloCatalogo("todos"));
});

test("los ocho tipos tienen íconos distintos", () => {
  const iconos = TIPOS_VEHICULO.map((t) => t.icono);
  assert.equal(new Set(iconos).size, 8);
});

test("un tipo desconocido se muestra como auto", () => {
  assert.equal(tipoVehiculo("lancha").valor, "auto");
  assert.equal(tipoVehiculo(undefined).valor, "auto");
});

test("el filtro muestra solo los tipos con vehículos", () => {
  const filtro = tiposDelFiltro([{ tipo: "auto" }, { tipo: "camioneta" }, { tipo: "moto" }, { tipo: "auto" }]);
  assert.deepEqual(filtro.map((t) => t.value), ["todos", "auto", "camioneta", "moto"]);
  assert.equal(filtro[0].label, "Todos");
  assert.equal(filtro[2].label, "Camionetas");
  assert.equal(filtro[2].icon, tipoVehiculo("camioneta").icono);
});

test("un vehículo sin tipo cuenta como auto en el filtro", () => {
  assert.deepEqual(tiposDelFiltro([{}]).map((t) => t.value), ["todos", "auto"]);
  assert.deepEqual(tiposDelFiltro([{ tipo: "lancha" }]).map((t) => t.value), ["todos", "auto"]);
});

test("sin vehículos el filtro muestra solo Todos", () => {
  assert.deepEqual(tiposDelFiltro([]).map((t) => t.value), ["todos"]);
  assert.deepEqual(tiposDelFiltro(undefined).map((t) => t.value), ["todos"]);
});
