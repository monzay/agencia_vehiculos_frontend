import { test } from "node:test";
import assert from "node:assert/strict";
import { GRUPOS, PARTES, lineaDeEstado, reconciliar } from "./configuracion-indice.js";

test("los grupos y las partes salen en el orden de la spec", () => {
  assert.deepEqual(
    GRUPOS.map((g) => g.etiqueta),
    ["La agencia", "Condiciones de venta", "Consultas", "Cuenta"],
  );
  assert.deepEqual(
    GRUPOS.map((g) => g.partes.map((p) => p.etiqueta)),
    [
      ["Ubicación", "Horarios de atención"],
      ["Financiación", "Medios de pago", "Garantía y usados"],
      ["Reparto entre asesores", "Chat web", "Crédito y privacidad"],
      ["Mis datos"],
    ],
  );
  assert.equal(PARTES.length, 9);
  assert.equal(new Set(PARTES.map((p) => p.id)).size, 9);
});

test("lineaDeEstado: los cambios sin guardar van antes que el resto", () => {
  const parte = { sucio: true, error: "falló", cargando: true, sinDefinir: 2, resumen: "Todo cargado" };
  assert.equal(lineaDeEstado(parte), "Cambios sin guardar");
  assert.equal(lineaDeEstado({ ...parte, sucio: false }), "No se pudo cargar");
  assert.equal(lineaDeEstado({ ...parte, sucio: false, error: null }), "Cargando…");
  assert.equal(lineaDeEstado({ ...parte, sucio: false, error: null, cargando: false }), "2 datos sin definir");
  assert.equal(lineaDeEstado({ resumen: "Todo cargado" }), "Todo cargado");
});

test("lineaDeEstado: singular y plural de los datos sin definir", () => {
  assert.equal(lineaDeEstado({ sinDefinir: 1, resumen: "x" }), "1 dato sin definir");
  assert.equal(lineaDeEstado({ sinDefinir: 3, resumen: "x" }), "3 datos sin definir");
  assert.equal(lineaDeEstado({ sinDefinir: 0, resumen: "x" }), "x");
});

test("reconciliar conserva el borrador con cambios y toma lo nuevo si no los hay", () => {
  const anterior = { direccion: "Calle 1", horas: { lun: ["9", "18"] } };
  const nuevo = { direccion: "Calle 2", horas: { lun: ["8", "17"] } };

  const editado = { direccion: "Mi calle", horas: { lun: ["9", "18"] } };
  assert.equal(reconciliar({ borrador: editado, anterior, nuevo }), editado);

  const igual = { direccion: "Calle 1", horas: { lun: ["9", "18"] } };
  assert.equal(reconciliar({ borrador: igual, anterior, nuevo }), nuevo);
});
