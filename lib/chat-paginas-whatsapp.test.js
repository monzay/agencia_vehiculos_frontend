import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Las páginas del chat que iban a mostrar "enlace vencido" o los 4 números primero miran si hay un "Consultar" pendiente.

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), "utf8");

for (const [nombre, ruta] of [
  ["/chat", "../app/chat/page.jsx"],
  ["/chat/[codigo]", "../app/chat/[codigo]/page.jsx"],
]) {
  test(`${nombre} lleva a WhatsApp el pendiente antes de mostrar la pantalla de vencido`, () => {
    const fuente = leer(ruta);

    assert.match(fuente, /pendienteParaWhatsapp\(/);
    assert.match(fuente, /urlWhatsAppBotConTexto\(/);
    assert.match(fuente, /window\.location\.assign\(/);
  });
}
