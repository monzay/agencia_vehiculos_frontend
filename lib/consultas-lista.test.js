import { test } from "node:test";
import assert from "node:assert/strict";
import { horaDeLaFila, vistaMovil, destinoDeVolver } from "./consultas-lista.js";

// Miércoles 09/12/2026, 15:00 en Argentina (UTC-3).
const AHORA = new Date("2026-12-09T18:00:00Z");

test("Hora de la fila", () => {
  assert.equal(horaDeLaFila("2026-12-09T17:05:00Z", AHORA), "14:05", "hoy: la hora");
  assert.equal(horaDeLaFila("2026-12-08T14:00:00Z", AHORA), "Ayer");
  assert.equal(horaDeLaFila("2026-12-06T14:00:00Z", AHORA), "domingo", "hace 3 días: el día en minúscula");
  assert.equal(horaDeLaFila("2026-11-25T14:00:00Z", AHORA), "25/11/2026", "hace dos semanas: la fecha");
  assert.equal(horaDeLaFila(null, AHORA), "");
  assert.equal(horaDeLaFila("no es una fecha", AHORA), "");
  // Medianoche: 02:00 UTC del 09/12 son las 23:00 del 08/12 en Argentina, o sea "Ayer".
  assert.equal(horaDeLaFila("2026-12-09T02:00:00Z", AHORA), "Ayer");
  // 03:00 UTC del 09/12 son las 00:00 en Argentina: ya es hoy.
  assert.equal(horaDeLaFila("2026-12-09T03:00:00Z", AHORA), "00:00");
  // Para Argentina todavía es 09/12 (23:00) aunque en UTC ya sea el 10.
  const casiMedianoche = new Date("2026-12-10T02:00:00Z");
  assert.equal(horaDeLaFila("2026-12-10T01:00:00Z", casiMedianoche), "22:00");
});

test("En el celular", () => {
  assert.equal(vistaMovil({ abiertaId: null }), "lista");
  assert.equal(vistaMovil({ abiertaId: undefined }), "lista");
  assert.equal(vistaMovil({ abiertaId: 42 }), "charla");
});

test("Volver desde Consultas", () => {
  const admin = ["resumen", "consultas", "tramites", "clientes"];
  assert.equal(destinoDeVolver({ anterior: "tramites", permitidas: admin }), "tramites", "hubo una anterior permitida");
  assert.equal(destinoDeVolver({ anterior: null, permitidas: admin }), "resumen", "sin anterior: Resumen");
  assert.equal(destinoDeVolver({ anterior: "consultas", permitidas: admin }), "resumen", "la anterior es Consultas");
  assert.equal(destinoDeVolver({ anterior: "contabilidad", permitidas: admin }), "resumen", "la anterior ya no está permitida");
  assert.equal(destinoDeVolver({ anterior: "tramites", permitidas: ["consultas"] }), null, "sin otras secciones no hay a dónde volver");
  assert.equal(destinoDeVolver({ anterior: null, permitidas: ["consultas", "vehiculos"] }), "vehiculos", "sin Resumen: la primera otra sección");
});
