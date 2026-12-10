import { test } from "node:test";
import assert from "node:assert/strict";
import { TEXTO_SEGUIR, telefonoValido, urlParaSeguir, crearClienteChat } from "./chat.js";
import { WHATSAPP_BOT } from "./constantes.js";

const BASE = "http://api.test";

test("telefonoValido acepta números con 10 dígitos o más, con espacios, guiones, paréntesis y +", () => {
  assert.equal(telefonoValido("0388 15 512-9241"), true);
  assert.equal(telefonoValido("388 512-9241"), true);
  assert.equal(telefonoValido("3885129241"), true);
  assert.equal(telefonoValido("+54 9 388 512 9241"), true);
  assert.equal(telefonoValido("(0388) 512-9241"), true);
});

test("telefonoValido rechaza menos de 10 dígitos, caracteres de más y largos mayores a 20", () => {
  for (const malo of ["", "9241", "512 9241", "388 512-924", "388 512-9241a", "388.512.9241", "388#5129241", "+54 9 388 512 9241 000", undefined, null, 3885129241]) {
    assert.equal(telefonoValido(malo), false, `debía rechazar ${String(malo)}`);
  }
  assert.equal(telefonoValido(" ".repeat(11) + "3885129241"), false, "21 caracteres");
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

  assert.equal((await cliente.verificar("c", "388 123-4567")).estado, "vencido");
  assert.equal(cliente.credencial(), null);
  assert.equal((await cliente.verificar("c", "388 512-9241")).estado, "ok");
  assert.equal(cliente.credencial(), "cred-1");
});
