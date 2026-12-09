import { test } from "node:test";
import assert from "node:assert/strict";
import { armarFilas, etiquetaDelDia, mostrarEscribiendo, msHastaApagar, ESPERA_ESCRIBIENDO_MS } from "./chat-aspecto.js";

// Miércoles 09/12/2026, 15:00 en Argentina (UTC-3).
const AHORA = new Date("2026-12-09T18:00:00Z");

test("Separador del día", () => {
  assert.equal(etiquetaDelDia("2026-12-09T14:00:00Z", AHORA), "Hoy");
  assert.equal(etiquetaDelDia("2026-12-08T14:00:00Z", AHORA), "Ayer");
  assert.equal(etiquetaDelDia("2026-12-06T14:00:00Z", AHORA), "domingo");
  assert.equal(etiquetaDelDia("2026-11-25T14:00:00Z", AHORA), "25/11/2026");
  assert.equal(etiquetaDelDia("2026-12-02T14:00:00Z", AHORA), "02/12/2026", "hace 7 días ya es fecha");
  assert.equal(etiquetaDelDia("no es una fecha", AHORA), "");
  // 02:00 UTC del 09/12 es las 23:00 del 08/12 en Argentina: es "Ayer", no "Hoy".
  assert.equal(etiquetaDelDia("2026-12-09T02:00:00Z", AHORA), "Ayer");
  // La medianoche argentina (03:00 UTC) ya es el día nuevo.
  assert.equal(etiquetaDelDia("2026-12-09T03:00:00Z", AHORA), "Hoy");
  // "Ahora" también se mide en Argentina: 01:00 UTC del 10/12 sigue siendo el 09/12.
  assert.equal(etiquetaDelDia("2026-12-09T14:00:00Z", new Date("2026-12-10T01:00:00Z")), "Hoy");
});

const msg = (id, autor, hora) => ({ id, autor, hora, texto: `m${id}` });
const tipos = (filas) => filas.filter((f) => f.tipo === "mensaje").map((f) => [f.mensaje.id, f.conCola]);

test("Cola de la burbuja", () => {
  const entrada = [
    msg(1, "jose", "2026-12-09T14:00:00Z"),
    msg(2, "jose", "2026-12-09T14:01:00Z"),
    msg(3, "jose", "2026-12-09T14:02:00Z"),
    msg(4, "cliente", "2026-12-09T14:03:00Z"),
  ];
  const copia = structuredClone(entrada);
  const filas = armarFilas(entrada, AHORA);
  assert.deepEqual(tipos(filas), [[1, true], [2, false], [3, false], [4, true]]);
  assert.deepEqual(entrada, copia, "no muta la entrada");
  assert.deepEqual(filas.filter((f) => f.tipo === "dia"), [{ tipo: "dia", clave: "dia-1", etiqueta: "Hoy" }]);

  // Un cambio de día corta la tanda aunque el autor sea el mismo.
  const dosDias = armarFilas([msg(1, "jose", "2026-12-08T14:00:00Z"), msg(2, "jose", "2026-12-09T14:00:00Z")], AHORA);
  assert.deepEqual(dosDias.map((f) => f.tipo), ["dia", "mensaje", "dia", "mensaje"]);
  assert.deepEqual(dosDias.filter((f) => f.tipo === "dia").map((f) => f.etiqueta), ["Ayer", "Hoy"]);
  assert.deepEqual(tipos(dosDias), [[1, true], [2, true]]);

  // Sin hora válida: no hay separador y sigue la tanda.
  const sinHora = armarFilas([msg(1, "jose", "2026-12-09T14:00:00Z"), msg(2, "jose", undefined), msg(3, "jose", "basura")], AHORA);
  assert.deepEqual(sinHora.map((f) => f.tipo), ["dia", "mensaje", "mensaje", "mensaje"]);
  assert.deepEqual(tipos(sinHora), [[1, true], [2, false], [3, false]]);

  assert.deepEqual(armarFilas([], AHORA), []);
});

test("Las filas conservan los datos del mensaje", () => {
  const local = { id: "x", autor: "cliente", hora: "2026-12-09T14:00:00Z", estado: "error" };
  const [, fila] = armarFilas([local], AHORA);
  assert.equal(fila.mensaje, local);
});

const ENVIADO_EN = 1_000_000;
const delCliente = { id: "a", autor: "cliente" };

test("José está por responder", () => {
  assert.equal(mostrarEscribiendo({ ultimo: delCliente, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN + 1000 }), true);
  assert.equal(mostrarEscribiendo({ ultimo: delCliente, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN }), true);
  assert.equal(mostrarEscribiendo({ ultimo: { id: "b", autor: "jose" }, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN + 1000 }), false);
  assert.equal(mostrarEscribiendo({ ultimo: { id: "c", autor: "asesor" }, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN + 1000 }), false);
  assert.equal(msHastaApagar({ enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN + 1000 }), ESPERA_ESCRIBIENDO_MS - 1000);
});

test("José no responde", () => {
  assert.equal(mostrarEscribiendo({ ultimo: delCliente, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN + ESPERA_ESCRIBIENDO_MS }), false);
  assert.equal(mostrarEscribiendo({ ultimo: { ...delCliente, estado: "error" }, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN + 1000 }), false);
  assert.equal(mostrarEscribiendo({ ultimo: delCliente, ahora: ENVIADO_EN }), false, "sin envío de esta pestaña (recarga)");
  assert.equal(mostrarEscribiendo({ ultimo: undefined, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN }), false);
  assert.equal(mostrarEscribiendo({ ultimo: delCliente, enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN - 5 }), false, "reloj hacia atrás");
  assert.equal(msHastaApagar({ enviadoEn: ENVIADO_EN, ahora: ENVIADO_EN + ESPERA_ESCRIBIENDO_MS * 2 }), 0);
});

test("José y el asesor seguidos", () => {
  const h = (n) => `2026-12-09T14:0${n}:00Z`;
  const entrada = [msg(1, "jose", h(0)), msg(2, "asesor", h(1)), msg(3, "asesor", h(2))];
  const copia = structuredClone(entrada);
  assert.deepEqual(tipos(armarFilas(entrada, AHORA)), [[1, true], [2, false], [3, false]]);
  assert.deepEqual(entrada, copia, "no muta la entrada");

  assert.deepEqual(tipos(armarFilas([msg(1, "asesor", h(0)), msg(2, "jose", h(1))], AHORA)), [[1, true], [2, false]]);
  assert.deepEqual(tipos(armarFilas([msg(1, "cliente", h(0)), msg(2, "asesor", h(1))], AHORA)), [[1, true], [2, true]]);
  assert.deepEqual(tipos(armarFilas([msg(1, "asesor", h(0)), msg(2, "cliente", h(1))], AHORA)), [[1, true], [2, true]]);
});
