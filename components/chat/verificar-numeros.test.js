import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { telefonoValido } from "../../lib/chat.js";

const fuente = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "verificar-numeros.jsx"), "utf8");

test("el campo pide el teléfono completo, con el texto del requisito", () => {
  assert.ok(fuente.includes("Para entrar, escribí tu número de celular, sin el +54 (por ejemplo, 388 412 3456)"));
  assert.match(fuente, /inputMode="tel"/);
  assert.match(fuente, /maxLength=\{20\}/);
  assert.doesNotMatch(fuente, /maxLength=\{4\}/);
  assert.doesNotMatch(fuente, /inputMode="numeric"/);
  assert.doesNotMatch(fuente, /digitosValidos/);
});

test("el botón dice Entrar y se habilita con telefonoValido", () => {
  assert.match(fuente, /telefonoValido\(/);
  assert.match(fuente, />\s*Entrar\s*</);
});

test("acepta 0388 15 512-9241 y no habilita Entrar con menos de 10 dígitos", () => {
  assert.equal(telefonoValido("0388 15 512-9241"), true);
  assert.equal(telefonoValido("388 512 924"), false);
  assert.equal(telefonoValido("512 9241"), false);
});

test("manda el teléfono tal cual lo escribió, sin sacarle los espacios", () => {
  assert.doesNotMatch(fuente, /replace\(\/\\s\+\/g/);
});
