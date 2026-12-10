import { test } from "node:test";
import assert from "node:assert/strict";
import { textoDelTitular } from "./credito-titular.js";

// chat-web-whatsapp, tarea 43: de quién es el CUIL que consultó el BCRA (consultas_crediticias.titular).

test("el titular del CUIL se lee como CUIL de su esposa, o de otra persona, y sin titular no hay texto", () => {
  assert.equal(textoDelTitular("esposa"), "CUIL de su esposa");
  assert.equal(textoDelTitular("papá"), "CUIL de su papá");
  assert.equal(textoDelTitular("otra persona"), "CUIL de otra persona");
  // Sin titular, el CUIL es del cliente: no hay nada que decir.
  assert.equal(textoDelTitular(null), null);
  assert.equal(textoDelTitular(undefined), null);
  assert.equal(textoDelTitular(""), null);
});
