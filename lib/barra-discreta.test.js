import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BARRA_DISCRETA } from "./barra-discreta.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const clases = BARRA_DISCRETA.split(/\s+/);
const SIN_WEBKIT = "[@supports_not_selector(::-webkit-scrollbar)]";

test("oculta las flechas de la barra", () => {
  assert.ok(clases.includes("[&::-webkit-scrollbar-button]:hidden"));
});

test("el riel y la esquina son transparentes", () => {
  assert.ok(clases.includes("[&::-webkit-scrollbar-track]:bg-transparent"));
  assert.ok(clases.includes("[&::-webkit-scrollbar-corner]:bg-transparent"));
});

test("el cursor es redondeado, fino y con hover", () => {
  assert.ok(clases.includes("[&::-webkit-scrollbar-thumb]:rounded-full"));
  assert.ok(clases.includes("[&::-webkit-scrollbar-thumb]:bg-white/15"));
  assert.ok(clases.includes("[&::-webkit-scrollbar-thumb]:bg-clip-padding"));
  assert.ok(clases.includes("[&::-webkit-scrollbar-thumb:hover]:bg-white/30"));
});

test("scrollbar-width y scrollbar-color solo van dentro de @supports not selector", () => {
  const propias = clases.filter((c) => /scrollbar-(width|color)/.test(c));
  assert.ok(propias.length >= 2);
  for (const c of propias) assert.ok(c.startsWith(SIN_WEBKIT), c);
});

test("Consultas usa BARRA_DISCRETA en sus contenedores con scroll", () => {
  for (const [archivo, minimo] of [
    ["components/panel/secciones/consultas.jsx", 1],
    ["components/panel/secciones/chat-consulta.jsx", 3],
  ]) {
    const fuente = readFileSync(join(RAIZ, archivo), "utf8");
    assert.match(fuente, /import \{ BARRA_DISCRETA \} from "@\/lib\/barra-discreta"/);
    const usos = fuente.match(/\$\{BARRA_DISCRETA\}/g) ?? [];
    assert.ok(usos.length >= minimo, `${archivo}: ${usos.length} usos`);
  }
});
