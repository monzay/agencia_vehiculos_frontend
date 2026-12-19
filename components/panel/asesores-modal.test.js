import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Test de código fuente, como resumen-tarjetas.test.js: node --test no carga JSX.
const carpeta = dirname(fileURLToPath(import.meta.url));
const asesores = readFileSync(join(carpeta, "secciones", "asesores.jsx"), "utf8");

test("Editar un asesor", () => {
  const inicio = asesores.indexOf("{/* Modal de alta / edicion */}");
  const fin = asesores.indexOf("<ConfirmarModal");
  assert.ok(inicio > -1 && fin > inicio);
  const modal = asesores.slice(inicio, fin);

  // Los únicos campos son Nombre, Email y contraseña, en ese orden.
  const etiquetas = [...modal.matchAll(/<Campo\s+label=("[^"]*"|\{[^}]*\})/g)].map((m) => m[1]);
  assert.equal(modal.match(/<Campo\b/g)?.length, 3);
  assert.equal(etiquetas.length, 3);
  assert.match(etiquetas[0], /Nombre/);
  assert.match(etiquetas[1], /Email/);
  assert.match(etiquetas[2], /contraseña/i);
  assert.doesNotMatch(modal, /Teléfono \/ WhatsApp/);
  assert.match(modal, /<BloqueSecciones/);

  // El formulario vacío y el de abrirEdicion no nombran teléfono ni Telegram.
  const formVacio = asesores.match(/const FORM_VACIO = \{[\s\S]*?\n\};/)?.[0];
  const formEdicion = asesores.match(/function abrirEdicion[\s\S]*?setForm\(\{[\s\S]*?\}\);/)?.[0];
  assert.ok(formVacio && formEdicion);
  assert.doesNotMatch(formVacio, /telefono|telegramId/);
  assert.doesNotMatch(formEdicion, /telefono|telegramId/);
});
