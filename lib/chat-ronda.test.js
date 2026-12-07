import { test } from "node:test";
import assert from "node:assert/strict";
import { CLAVE_CREDENCIAL, crearClienteChat, enviarConReintento, horaCorta, juntarMensajes, nuevoIdDeMensaje } from "./chat.js";

const BASE = "http://api.test";

function respuesta(status, cuerpo = {}) {
  return { ok: status >= 200 && status < 300, status, json: async () => cuerpo };
}

function almacenQueLanza() {
  const fallar = () => {
    throw new Error("almacenamiento bloqueado");
  };
  return { getItem: fallar, setItem: fallar, removeItem: fallar };
}

test("juntarMensajes devuelve el mismo array si ningún mensaje nuevo trae un id desconocido", () => {
  const actuales = [{ id: "1", texto: "a" }, { id: "2", texto: "b" }];
  assert.equal(juntarMensajes(actuales, []), actuales);
  assert.equal(juntarMensajes(actuales, [{ id: "2", texto: "otro" }]), actuales);
});

test("juntarMensajes sigue agregando los ids desconocidos sin mutar", () => {
  const actuales = [{ id: "1" }];
  const juntos = juntarMensajes(actuales, [{ id: "2" }]);
  assert.notEqual(juntos, actuales);
  assert.equal(actuales.length, 1);
  assert.deepEqual(juntos.map((m) => m.id), ["1", "2"]);
});

test("horaCorta devuelve vacío con una fecha inválida", () => {
  assert.equal(horaCorta("no es una fecha"), "");
  assert.equal(horaCorta(undefined), "");
  assert.equal(horaCorta("2026-12-07T15:30:00Z"), "12:30");
});

test("cada pedido lleva una señal de corte por tiempo", async () => {
  const señales = [];
  const fetch = async (url, opciones) => {
    señales.push(opciones.signal);
    return respuesta(200, { mensajes: [], hayMas: false });
  };
  const cliente = crearClienteChat({ fetch, base: BASE, almacen: { getItem: () => "tok", setItem() {}, removeItem() {} } });
  await cliente.leer(0);
  assert.ok(señales[0] instanceof AbortSignal);
});

test("un timeout cuenta como error de red y se reintenta con el mismo id", async () => {
  let llamadas = 0;
  const cliente = {
    enviar: async (mensaje) => {
      llamadas += 1;
      if (llamadas === 1) throw new DOMException("tiempo agotado", "TimeoutError");
      return { mensajes: [], id: mensaje.id };
    },
  };
  const resultado = await enviarConReintento(cliente, { id: "x" }, { esperar: async () => {} });
  assert.equal(llamadas, 2);
  assert.equal(resultado.id, "x");
});

test("un almacenamiento que lanza no rompe entrar y la credencial queda en memoria", async () => {
  const fetch = async () => respuesta(200, { ok: true, estado: "ok", credencial: "cred-1" });
  const cliente = crearClienteChat({ fetch, base: BASE, almacen: almacenQueLanza() });
  const resultado = await cliente.entrar("abc");
  assert.equal(resultado.estado, "ok");
  assert.equal(cliente.credencial(), "cred-1");
  cliente.olvidar();
  assert.equal(cliente.credencial(), null);
});

test("un almacenamiento que lanza al guardar sigue mandando la credencial en memoria", async () => {
  const encabezados = [];
  const fetch = async (url, opciones) => {
    encabezados.push(opciones.headers);
    return url.endsWith("/entrar") ? respuesta(200, { estado: "ok", credencial: "cred-2" }) : respuesta(200, { mensajes: [], hayMas: false });
  };
  const cliente = crearClienteChat({ fetch, base: BASE, almacen: almacenQueLanza() });
  await cliente.entrar("abc");
  await cliente.leer(0);
  assert.equal(encabezados[1].Authorization, "Bearer cred-2");
  assert.ok(CLAVE_CREDENCIAL);
});

test("nuevoIdDeMensaje arma un uuid v4 con getRandomValues si no hay randomUUID", () => {
  const cripto = {
    getRandomValues: (bytes) => {
      bytes.fill(255);
      return bytes;
    },
  };
  const id = nuevoIdDeMensaje(cripto);
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test("nuevoIdDeMensaje usa randomUUID cuando existe", () => {
  assert.equal(nuevoIdDeMensaje({ randomUUID: () => "fijo" }), "fijo");
});
