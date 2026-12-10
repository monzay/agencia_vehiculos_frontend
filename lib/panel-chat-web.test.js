import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avisoTrasEnvio, canalDeEntrada, etiquetaDelMensaje, opcionesDeCanal, partesDeLaEtiqueta, siguienteCanal, textoDelContador,
} from "./panel-chat-web.js";

// chat-web-whatsapp, tarea 13: la lógica pura del panel (autor y canal de cada mensaje, qué canal se
// ofrece y el contador del mes). El detalle de la consulta trae `canal` y `remitente` por mensaje.

const MOTIVO_INTERRUPTOR = "El admin desactivó los envíos por WhatsApp de los asesores";
const MOTIVO_VENTANA = "Pasaron más de 24 h desde el último WhatsApp del cliente";

// --- etiquetaDelMensaje ---

test("etiquetaDelMensaje: el cliente por WhatsApp", () => {
  const m = { canal: "whatsapp", remitente: { autor: "cliente" } };
  assert.equal(etiquetaDelMensaje(m), "Cliente · WhatsApp");
});

test("etiquetaDelMensaje: José por la web", () => {
  const m = { canal: "web", remitente: { autor: "jose" } };
  assert.equal(etiquetaDelMensaje(m), "José · Web");
});

test("etiquetaDelMensaje: el asesor lleva su nombre", () => {
  const m = { canal: "web", remitente: { autor: "asesor", nombre: "Martín" } };
  assert.equal(etiquetaDelMensaje(m), "Asesor · Martín · Web");
});

test("etiquetaDelMensaje: un asesor sin nombre no deja un separador vacío", () => {
  const m = { canal: "whatsapp", remitente: { autor: "asesor" } };
  assert.equal(etiquetaDelMensaje(m), "Asesor · WhatsApp");
});

test("etiquetaDelMensaje: un mensaje sin canal se toma como WhatsApp", () => {
  assert.equal(etiquetaDelMensaje({ remitente: { autor: "jose" } }), "José · WhatsApp");
  assert.equal(etiquetaDelMensaje({ canal: null, remitente: { autor: "cliente" } }), "Cliente · WhatsApp");
});

// --- opcionesDeCanal ---

test("opcionesDeCanal: con la ventana abierta y sin interruptor, las dos se ofrecen", () => {
  const o = opcionesDeCanal({ ventanaAbierta: true, whatsappSoloBot: false, rol: "asesor", tunelDisponible: true });
  assert.equal(o.web.habilitado, true);
  assert.equal(o.whatsapp.habilitado, true);
  assert.equal(o.whatsapp.motivo ?? null, null);
});

test("opcionesDeCanal: un asesor con el interruptor prendido no manda por WhatsApp", () => {
  const o = opcionesDeCanal({ ventanaAbierta: true, whatsappSoloBot: true, rol: "asesor", tunelDisponible: true });
  assert.equal(o.web.habilitado, true);
  assert.equal(o.whatsapp.habilitado, false);
  assert.equal(o.whatsapp.motivo, MOTIVO_INTERRUPTOR);
});

test("opcionesDeCanal: el admin sigue mandando por WhatsApp con el interruptor prendido", () => {
  const o = opcionesDeCanal({ ventanaAbierta: true, whatsappSoloBot: true, rol: "admin", tunelDisponible: true });
  assert.equal(o.whatsapp.habilitado, true);
});

test("opcionesDeCanal: con la ventana cerrada WhatsApp queda deshabilitado con su motivo y la web sigue", () => {
  const o = opcionesDeCanal({ ventanaAbierta: false, whatsappSoloBot: false, rol: "admin", tunelDisponible: true });
  assert.equal(o.web.habilitado, true);
  assert.equal(o.whatsapp.habilitado, false);
  assert.equal(o.whatsapp.motivo, MOTIVO_VENTANA);
});

test("opcionesDeCanal: si valen el interruptor y la ventana, va el motivo del interruptor", () => {
  const o = opcionesDeCanal({ ventanaAbierta: false, whatsappSoloBot: true, rol: "asesor", tunelDisponible: true });
  assert.equal(o.whatsapp.habilitado, false);
  assert.equal(o.whatsapp.motivo, MOTIVO_INTERRUPTOR);
});

test("opcionesDeCanal: con la ventana cerrada y el interruptor prendido, el admin ve el motivo de la ventana", () => {
  const o = opcionesDeCanal({ ventanaAbierta: false, whatsappSoloBot: true, rol: "admin", tunelDisponible: true });
  assert.equal(o.whatsapp.habilitado, false);
  assert.equal(o.whatsapp.motivo, MOTIVO_VENTANA);
});

test("Sin chat web, el asesor responde por WhatsApp", () => {
  const o = opcionesDeCanal({ ventanaAbierta: true, whatsappSoloBot: false, rol: "asesor", configuracion: "lista", tunelDisponible: false });
  assert.equal(o.whatsapp.habilitado, true);
  assert.deepEqual(o.web, { habilitado: false, motivo: "El chat web no está disponible" });
  assert.equal(canalDeEntrada(o), "whatsapp");
});

test("Con chat web y la ventana cerrada, queda Web", () => {
  const o = opcionesDeCanal({ ventanaAbierta: false, whatsappSoloBot: false, rol: "asesor", configuracion: "lista", tunelDisponible: true });
  assert.equal(o.web.habilitado, true);
  assert.deepEqual(o.whatsapp, { habilitado: false, motivo: MOTIVO_VENTANA });
  assert.equal(canalDeEntrada(o), "web");
});

test("canalDeEntrada: sin chat web y con la ventana cerrada no hay canal", () => {
  const o = opcionesDeCanal({ ventanaAbierta: false, whatsappSoloBot: false, rol: "asesor", configuracion: "lista", tunelDisponible: false });
  assert.equal(canalDeEntrada(o), null);
});

test("opcionesDeCanal: mientras la configuración carga o falla, Web tampoco se ofrece", () => {
  const base = { ventanaAbierta: true, whatsappSoloBot: false, rol: "admin", tunelDisponible: true };
  assert.deepEqual(opcionesDeCanal({ ...base, configuracion: "cargando" }).web, { habilitado: false, motivo: "Cargando…" });
  assert.deepEqual(opcionesDeCanal({ ...base, configuracion: "error" }).web, { habilitado: false, motivo: "No se pudo leer la configuración" });
});

// --- textoDelContador ---

test("textoDelContador: arma la línea del mes y la marca como estimación", () => {
  const r = textoDelContador({ enviados: 78, plantillas: 3, web: 300, estimacion: true });
  assert.equal(r.texto, "78 mensajes de WhatsApp (3 plantillas) · 300 por la web");
  assert.equal(r.estimacion, true);
});

test("textoDelContador: usa el singular con un solo mensaje y una sola plantilla", () => {
  const r = textoDelContador({ enviados: 1, plantillas: 1, web: 1, estimacion: true });
  assert.equal(r.texto, "1 mensaje de WhatsApp (1 plantilla) · 1 por la web");
});

test("textoDelContador: separa los miles con el formato es-AR", () => {
  const r = textoDelContador({ enviados: 1250, plantillas: 0, web: 3400, estimacion: true });
  assert.equal(r.texto, "1.250 mensajes de WhatsApp (0 plantillas) · 3.400 por la web");
});

test("textoDelContador: sin la marca del backend no afirma que sea una estimación", () => {
  const r = textoDelContador({ enviados: 5, plantillas: 0, web: 0 });
  assert.equal(r.estimacion, false);
});

// --- ronda de la revisión del panel ---

test("etiquetaDelMensaje: sin remitente cae al autor de la burbuja, no a Cliente", () => {
  assert.equal(etiquetaDelMensaje({ canal: "web", autor: "bot" }), "José · Web");
  assert.equal(etiquetaDelMensaje({ canal: "whatsapp", autor: "humano" }), "Asesor · WhatsApp");
  assert.equal(etiquetaDelMensaje({}), "Cliente · WhatsApp");
});

test("opcionesDeCanal: mientras no se leyó la configuración WhatsApp no se ofrece", () => {
  const base = { ventanaAbierta: true, whatsappSoloBot: false, rol: "admin", tunelDisponible: true };
  assert.deepEqual(opcionesDeCanal({ ...base, configuracion: "cargando" }).whatsapp, { habilitado: false, motivo: "Cargando…" });
  assert.deepEqual(opcionesDeCanal({ ...base, configuracion: "error" }).whatsapp, {
    habilitado: false,
    motivo: "No se pudo leer la configuración",
  });
  assert.equal(opcionesDeCanal({ ...base, rol: null }).whatsapp.motivo, "Cargando…");
});

test("textoDelContador: un número que falta se muestra como raya", () => {
  assert.equal(textoDelContador({ enviados: 4 }).texto, "4 mensajes de WhatsApp (— plantillas) · — por la web");
});

test("Etiquetas de autor y canal", () => {
  assert.deepEqual(partesDeLaEtiqueta({ canal: "whatsapp", remitente: { autor: "cliente" } }), {
    autor: "cliente", nombreAutor: "Cliente", nombre: null, canal: "whatsapp", nombreCanal: "WhatsApp",
  });
  assert.deepEqual(partesDeLaEtiqueta({ canal: "web", remitente: { autor: "jose" } }), {
    autor: "jose", nombreAutor: "José", nombre: null, canal: "web", nombreCanal: "Web",
  });
  assert.deepEqual(partesDeLaEtiqueta({ canal: "web", remitente: { autor: "asesor", nombre: "Martín" } }), {
    autor: "asesor", nombreAutor: "Asesor", nombre: "Martín", canal: "web", nombreCanal: "Web",
  });
  const sinCanal = partesDeLaEtiqueta({ remitente: { autor: "jose" } });
  assert.equal(sinCanal.canal, "whatsapp");
  assert.equal(sinCanal.nombreCanal, "WhatsApp");
});

// --- chat-web-whatsapp, tarea 36: el canal del asesor sin sorpresas ---

const baseCanal = { whatsappSoloBot: false, rol: "admin", configuracion: "lista", tunelDisponible: true };
const conVentanaAbierta = opcionesDeCanal({ ...baseCanal, ventanaAbierta: true });
const conVentanaCerrada = opcionesDeCanal({ ...baseCanal, ventanaAbierta: false });
const AVISO_VENTANA = `Se cambió a Web: ${MOTIVO_VENTANA}`;

test("Se cierra la ventana con la consulta abierta", () => {
  const r = siguienteCanal({ antes: conVentanaAbierta, ahora: conVentanaCerrada, elegido: null, enUso: "whatsapp" });
  assert.deepEqual(r, { canal: "web", elegido: null, aviso: AVISO_VENTANA });
});

test("El cliente vuelve a escribir por WhatsApp", () => {
  const r = siguienteCanal({ antes: conVentanaCerrada, ahora: conVentanaAbierta, elegido: null, enUso: "web" });
  assert.deepEqual(r, { canal: "whatsapp", elegido: null, aviso: "Se cambió a WhatsApp: el cliente volvió a escribir por WhatsApp" });
});

test("Lo elegido que dejó de servir no vuelve solo", () => {
  const cerrada = siguienteCanal({ antes: conVentanaAbierta, ahora: conVentanaCerrada, elegido: "whatsapp", enUso: "whatsapp" });
  assert.deepEqual(cerrada, { canal: "web", elegido: "web", aviso: AVISO_VENTANA });
  const vuelve = siguienteCanal({ antes: conVentanaCerrada, ahora: conVentanaAbierta, elegido: cerrada.elegido, enUso: cerrada.canal });
  assert.equal(vuelve.canal, "web");
  assert.equal(vuelve.elegido, "web");
  assert.equal(vuelve.aviso, null);
});

test("El aviso se va con el envío", () => {
  assert.equal(avisoTrasEnvio(AVISO_VENTANA, true), null);
});

test("El aviso queda si el envío falla", () => {
  assert.equal(avisoTrasEnvio(AVISO_VENTANA, false), AVISO_VENTANA);
});

test("El asesor cambia de canal a mano", () => {
  const r = siguienteCanal({ antes: conVentanaAbierta, ahora: conVentanaAbierta, elegido: "web", enUso: "whatsapp" });
  assert.deepEqual(r, { canal: "web", elegido: "web", aviso: null });
});

test("siguienteCanal: la primera carga no avisa", () => {
  const r = siguienteCanal({ antes: null, ahora: conVentanaCerrada, elegido: null, enUso: null });
  assert.deepEqual(r, { canal: "web", elegido: null, aviso: null });
});

test("siguienteCanal: sin ningún canal no hay aviso de cambio y no queda nada elegido", () => {
  const sinNada = opcionesDeCanal({ ...baseCanal, ventanaAbierta: false, tunelDisponible: false });
  const r = siguienteCanal({ antes: conVentanaAbierta, ahora: sinNada, elegido: "whatsapp", enUso: "whatsapp" });
  assert.deepEqual(r, { canal: null, elegido: null, aviso: null });
});

test("siguienteCanal: sin lo elegido ni aviso, un canal en uso que se apaga avisa su motivo", () => {
  const conWebCerrada = opcionesDeCanal({ ...baseCanal, ventanaAbierta: false });
  const soloWhatsApp = opcionesDeCanal({ ...baseCanal, ventanaAbierta: true, tunelDisponible: false });
  const r = siguienteCanal({ antes: conWebCerrada, ahora: soloWhatsApp, elegido: null, enUso: "web" });
  assert.equal(r.canal, "whatsapp");
  assert.equal(r.aviso, "Se cambió a WhatsApp: el cliente volvió a escribir por WhatsApp");
});
