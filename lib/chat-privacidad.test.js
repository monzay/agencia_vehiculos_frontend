import { test } from "node:test";
import assert from "node:assert/strict";
import { TEXTO_SEGUIR, digitosValidos, urlParaSeguir, crearClienteChat } from "./chat.js";
import { WHATSAPP_BOT } from "./constantes.js";

const BASE = "http://api.test";

test("digitosValidos acepta 4 dígitos, con o sin espacios alrededor", () => {
  assert.equal(digitosValidos("9241"), true);
  assert.equal(digitosValidos(" 9241 "), true);
  assert.equal(digitosValidos("92 41"), true);
  assert.equal(digitosValidos("0000"), true);
  assert.equal(digitosValidos("  92 4 1	"), true);
  assert.equal(digitosValidos("	9241	"), true);
  assert.equal(digitosValidos("9  2  4  1"), true);
});

test("digitosValidos rechaza lo que no son exactamente 4 dígitos", () => {
  for (const malo of ["", "924", "92411", "  92 4 1 5	", "92a1", "9.41", "-924", undefined, null, 9241]) {
    assert.equal(digitosValidos(malo), false, `debía rechazar ${String(malo)}`);
  }
});

test("urlParaSeguir arma el enlace a wa.me con el texto fijo y sin código de asesor", () => {
  assert.equal(TEXTO_SEGUIR, "Quiero seguir con mi consulta");
  const url = urlParaSeguir();
  assert.equal(url, `https://wa.me/${WHATSAPP_BOT}?text=Quiero%20seguir%20con%20mi%20consulta`);
  assert.equal(url.includes("[AS:"), false);
});

test("urlParaSeguir usa el número que se le da si son solo dígitos", () => {
  assert.equal(urlParaSeguir("5491100000000"), "https://wa.me/5491100000000?text=Quiero%20seguir%20con%20mi%20consulta");
});

test("urlParaSeguir cae al número de producción si el número trae algo que no es un dígito", () => {
  const esperado = urlParaSeguir(WHATSAPP_BOT);
  for (const malo of ["+549110000", "54911 0000", "abc", "123/../x", "", "5491?x=1"]) {
    assert.equal(urlParaSeguir(malo), esperado, `con ${malo}`);
  }
});

test("clienteChat.verificar con ok guarda la credencial y con vencido no", async () => {
  const datos = new Map();
  const almacen = { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, String(v)), removeItem: (k) => datos.delete(k) };
  const respuestas = [{ ok: true, estado: "vencido" }, { ok: true, estado: "ok", credencial: "cred-1" }];
  const fetch = async () => ({ ok: true, status: 200, json: async () => respuestas.shift() });
  const cliente = crearClienteChat({ fetch, base: BASE, almacen });

  assert.equal((await cliente.verificar("c", "1234")).estado, "vencido");
  assert.equal(cliente.credencial(), null);
  assert.equal((await cliente.verificar("c", "9241")).estado, "ok");
  assert.equal(cliente.credencial(), "cred-1");
});
