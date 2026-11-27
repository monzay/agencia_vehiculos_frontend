import { test } from "node:test";
import assert from "node:assert/strict";
import { fechaDeConsulta } from "./fecha-consulta.js";

// Argentina es UTC-3 todo el año (sin horario de verano).
const utc = (texto) => new Date(texto);

test("fechaDeConsulta dice Hoy, Ayer o la fecha, en hora de Argentina, y la hora aparte", () => {
  const ahora = utc("2026-11-27T17:30:00Z"); // 14:30 del 27/11 en Argentina

  assert.deepEqual(fechaDeConsulta("2026-11-27T17:05:00Z", ahora), { fecha: "Hoy", hora: "14:05:00" });
  assert.deepEqual(fechaDeConsulta("2026-11-26T02:50:09Z", ahora), { fecha: "25/11/2026", hora: "23:50:09" });
  assert.deepEqual(fechaDeConsulta("2026-11-26T23:50:00Z", ahora), { fecha: "Ayer", hora: "20:50:00" });
  assert.deepEqual(fechaDeConsulta("2026-11-20T13:00:00Z", ahora), { fecha: "20/11/2026", hora: "10:00:00" });
  assert.deepEqual(fechaDeConsulta("2025-12-31T15:00:00Z", ahora), { fecha: "31/12/2025", hora: "12:00:00" });
});

test("fechaDeConsulta usa el día de Argentina: 23:50 de ayer es Ayer aunque en UTC sea hoy", () => {
  const ahora = utc("2026-11-27T03:10:00Z"); // 00:10 del 27/11 en Argentina, 03:10 del 27 en UTC
  const resultado = fechaDeConsulta("2026-11-27T02:50:00Z", ahora); // 23:50 del 26/11 en Argentina, mismo día UTC

  assert.deepEqual(resultado, { fecha: "Ayer", hora: "23:50:00" });
  // Y al revés: son las 22:00 del 27/11 en Argentina (ya es 28 en UTC) y una de las 21:30 de ese mismo día sigue siendo Hoy.
  const noche = utc("2026-11-28T01:00:00Z");
  assert.deepEqual(fechaDeConsulta("2026-11-28T00:30:00Z", noche), { fecha: "Hoy", hora: "21:30:00" });
  assert.equal(fechaDeConsulta("2026-11-27T02:50:00Z", noche).fecha, "Ayer");
});

test("fechaDeConsulta cruza el cambio de mes y de año: el día anterior al 1 es Ayer", () => {
  assert.equal(fechaDeConsulta("2026-12-01T05:00:00Z", utc("2026-12-01T20:00:00Z")).fecha, "Hoy");
  assert.equal(fechaDeConsulta("2026-11-30T20:00:00Z", utc("2026-12-01T20:00:00Z")).fecha, "Ayer");
  assert.equal(fechaDeConsulta("2026-12-31T20:00:00Z", utc("2027-01-01T15:00:00Z")).fecha, "Ayer");
});

test("fechaDeConsulta sin fecha devuelve un guion y sin hora", () => {
  assert.deepEqual(fechaDeConsulta(null), { fecha: "—", hora: null });
  assert.deepEqual(fechaDeConsulta(undefined, utc("2026-11-27T17:30:00Z")), { fecha: "—", hora: null });
});
