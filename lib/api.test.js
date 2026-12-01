import { test } from "node:test";
import assert from "node:assert/strict";
import { obtenerVehiculo } from "./api.js";

// qr-por-vehiculo: `pedir` es interno; se prueba por obtenerVehiculo.
// api.js ya cuida window/localStorage con `typeof window`, así que corre en node.

test("pedir: el error trae el status HTTP", async (t) => {
  const fetchOriginal = globalThis.fetch;
  t.after(() => { globalThis.fetch = fetchOriginal; });

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ ok: false, error: "Vehiculo no encontrado" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });

  await assert.rejects(
    () => obtenerVehiculo("13"),
    (err) => {
      assert.equal(err.status, 404);
      assert.equal(err.message, "Vehiculo no encontrado");
      return true;
    }
  );
});
