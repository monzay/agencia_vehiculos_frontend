import { test } from "node:test";
import assert from "node:assert/strict";
import { accionPrincipal, botonDeCanal, insigniasDeEstado, quienAtiende } from "./consultas-celular.js";

// chat-web-whatsapp, tarea 31: la lógica pura de la charla del celular con ficha aparte.

test("insigniasDeEstado: clasificación, seguimiento y asesor, en ese orden", () => {
  const r = insigniasDeEstado({ clasificacion: "CALIENTE", atendido: null, asesor: "Laura" });
  assert.deepEqual(r.map((i) => i.clave), ["clasificacion", "seguimiento", "asesor"]);
  assert.deepEqual(r.map((i) => i.texto), ["CALIENTE", "Pendiente", "Laura"]);
  assert.equal(r[0].variante, "peligro");
  assert.equal(r[1].variante, "alerta");
  assert.equal(r[2].variante, "info");
});

test("insigniasDeEstado: atendida y variantes de la clasificación", () => {
  const tibia = insigniasDeEstado({ clasificacion: "TIBIO", atendido: { at: "2026-12-09" }, asesor: "Laura" });
  assert.equal(tibia[0].variante, "alerta");
  assert.equal(tibia[1].texto, "Atendida");
  assert.equal(tibia[1].variante, "exito");
  const fria = insigniasDeEstado({ clasificacion: "FRIO", atendido: null, asesor: "Laura" });
  assert.equal(fria[0].variante, "info");
});

test("insigniasDeEstado: sin clasificación no hay insignia y sin asesor dice Sin asignar", () => {
  const r = insigniasDeEstado({ clasificacion: null, atendido: null, asesor: null });
  assert.deepEqual(r.map((i) => i.clave), ["seguimiento", "asesor"]);
  assert.equal(r[1].texto, "Sin asignar");
});

test("accionPrincipal: sin avance, Avanzar solo si se puede", () => {
  assert.deepEqual(accionPrincipal({ avance: null, puedeAvanzar: true, puedeVerAvance: true }), { tipo: "avanzar", texto: "Avanzar" });
  assert.equal(accionPrincipal({ avance: null, puedeAvanzar: false, puedeVerAvance: true }), null);
});

test("accionPrincipal: con avance, Ver trámite o Ver seña, y no Avanzar", () => {
  assert.deepEqual(accionPrincipal({ avance: { tipo: "tramite" }, puedeAvanzar: true, puedeVerAvance: true }), { tipo: "ver", texto: "Ver trámite" });
  assert.deepEqual(accionPrincipal({ avance: { tipo: "sena" }, puedeAvanzar: true, puedeVerAvance: true }), { tipo: "ver", texto: "Ver seña" });
  assert.equal(accionPrincipal({ avance: { tipo: "sena" }, puedeAvanzar: true, puedeVerAvance: false }), null);
});

test("botonDeCanal: texto, aria-label y tono de cada canal", () => {
  assert.deepEqual(botonDeCanal("web"), { etiqueta: "Web", aria: "Canal de respuesta: Web. Cambiar canal", tono: "web" });
  assert.deepEqual(botonDeCanal("whatsapp"), { etiqueta: "WhatsApp", aria: "Canal de respuesta: WhatsApp. Cambiar canal", tono: "whatsapp" });
});

test("botonDeCanal: sin canal disponible dice Sin canal y no se hace pasar por Web", () => {
  assert.deepEqual(botonDeCanal(null), { etiqueta: "Sin canal", aria: "Canal de respuesta: ninguno disponible. Ver motivos", tono: "neutro" });
});

test("quienAtiende: el bot o la persona, según botPausado", () => {
  assert.deepEqual(quienAtiende(false), { quien: "bot", linea: "La atiende el bot", ficha: "El bot (José)" });
  assert.deepEqual(quienAtiende(true), { quien: "persona", linea: "La estás atendiendo vos", ficha: "Una persona (el bot está en pausa)" });
});
