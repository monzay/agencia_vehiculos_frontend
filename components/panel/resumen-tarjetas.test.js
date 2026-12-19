import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Tests de código fuente, como los de consultas-error.test.js: node --test no carga JSX.
const carpeta = dirname(fileURLToPath(import.meta.url));
const resumen = readFileSync(join(carpeta, "secciones", "resumen.jsx"), "utf8");

const titulosDe = (bloque) => [...bloque.matchAll(/<TarjetaMetrica\s+titulo="([^"]+)"/g)].map((m) => m[1]);

test("Entrar a Resumen", () => {
  // Se separa el bloque "Resumen general" del bloque "Hoy".
  const inicioGeneral = resumen.indexOf("Resumen general");
  const inicioHoy = resumen.indexOf(">Hoy<");
  assert.ok(inicioGeneral > -1 && inicioHoy > inicioGeneral);
  const general = resumen.slice(inicioGeneral, inicioHoy);
  const hoy = resumen.slice(inicioHoy);

  assert.deepEqual(titulosDe(general), [
    "Total clientes",
    "Consultas totales",
    "Consultas calientes",
    "Consultas tibias",
    "Consultas frías",
    "Visitas totales",
  ]);
  assert.deepEqual(titulosDe(hoy), [
    "Clientes hoy",
    "Consultas hoy",
    "Calientes hoy",
    "Tibios hoy",
    "Fríos hoy",
    "Visitas hoy",
  ]);
  assert.doesNotMatch(resumen, /Quieren vender/);
});

test("Filas completas", () => {
  // Solo las dos grillas de tarjetas llevan 2 / 3 / 6 columnas: filas completas con seis tarjetas.
  const grillas = resumen.match(/grid grid-cols-2 [^"]*/g) ?? [];
  assert.equal(grillas.length, 2);
  for (const grilla of grillas) {
    assert.match(grilla, /grid-cols-2 lg:grid-cols-3 xl:grid-cols-6/);
  }
  assert.doesNotMatch(resumen, /xl:grid-cols-7/);
});
