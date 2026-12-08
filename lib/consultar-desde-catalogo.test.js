import { test } from "node:test";
import assert from "node:assert/strict";
import { CLAVE_CREDENCIAL } from "./chat.js";
import { WHATSAPP_BOT, obtenerUrlWhatsAppBotVehiculo, mensajeConsultaVehiculo } from "./constantes.js";
import { CLAVE_PENDIENTE, VIGENCIA_PENDIENTE_MS, destinoDeConsultar, pendienteParaMandar, borrarPendiente } from "./consultar-desde-catalogo.js";

// "Consultar" con el chat web abierto: el pendiente viaja en sessionStorage hasta que /chat lo manda.
// Almacenes falsos en memoria y reloj fijo: sin navegador, sin red.

const AHORA = 1_800_000_000_000;
const reloj = () => AHORA;
const DIEZ_MINUTOS = 10 * 60 * 1000;
const CREDENCIAL = "credencial-del-dispositivo";
const ID = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";
const OTRO_ID = "0a1b2c3d-4e5f-4a6b-9c8d-7e6f5a4b3c2d";
const AGENCIA = "Ortega Automotores";
const CORVEN = { ref: "25", brand: "Corven", model: "Energy", year: 2025 };
const TEXTO_CORVEN = "Hola Ortega Automotores! Estoy interesado en el Corven Energy 2025. ¿Podrían darme más información? (REF #25)";

function almacenFalso(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => void datos.set(clave, String(valor)),
    removeItem: (clave) => void datos.delete(clave),
  };
}

const almacenQueTira = () => {
  const tirar = () => {
    throw new Error("almacenamiento bloqueado");
  };
  return { getItem: tirar, setItem: tirar, removeItem: tirar };
};

const conChatAbierto = (credencial = CREDENCIAL) => almacenFalso({ [CLAVE_CREDENCIAL]: credencial });

const pendienteValido = (cambios = {}) => ({ texto: TEXTO_CORVEN, id: ID, credencial: CREDENCIAL, hora: AHORA - 1000, ...cambios });
const sesionCon = (pendiente) => almacenFalso({ [CLAVE_PENDIENTE]: typeof pendiente === "string" ? pendiente : JSON.stringify(pendiente) });

function consultar({ local = conChatAbierto(), sesion = almacenFalso(), vehiculo = CORVEN, slug = "", nuevoId = () => ID } = {}) {
  const texto = mensajeConsultaVehiculo(vehiculo, AGENCIA, slug);
  const urlWhatsApp = obtenerUrlWhatsAppBotVehiculo(vehiculo, AGENCIA, slug);
  const destino = destinoDeConsultar({ texto, urlWhatsApp, local, sesion, ahora: reloj, nuevoId });
  return { destino, texto, urlWhatsApp, local, sesion };
}

test("Consulta un auto desde el catálogo que le pasó José", () => {
  const { destino, sesion } = consultar();

  assert.equal(destino, "/chat");
  assert.deepEqual(JSON.parse(sesion.getItem(CLAVE_PENDIENTE)), { texto: TEXTO_CORVEN, id: ID, credencial: CREDENCIAL, hora: AHORA });
  assert.deepEqual(pendienteParaMandar({ local: conChatAbierto(), sesion, ahora: reloj }), {
    texto: TEXTO_CORVEN,
    id: ID,
    credencial: CREDENCIAL,
    hora: AHORA,
  });
});

test("Consulta desde la ficha o la portada", () => {
  // La ficha trae el auto con `id` y sin `ref`: el texto lleva el mismo (REF #25).
  const ficha = consultar({ vehiculo: { id: 25, brand: "Corven", model: "Energy", year: 2025 } });
  assert.equal(ficha.destino, "/chat");
  assert.equal(JSON.parse(ficha.sesion.getItem(CLAVE_PENDIENTE)).texto, TEXTO_CORVEN);

  // La portada se renderiza en el servidor con la URL de WhatsApp: esa URL no cambia, solo cambia el destino al tocar.
  const portada = consultar();
  assert.equal(portada.destino, "/chat");
  assert.equal(portada.urlWhatsApp, `https://wa.me/${WHATSAPP_BOT}?text=${encodeURIComponent(TEXTO_CORVEN)}`);
  assert.equal(JSON.parse(portada.sesion.getItem(CLAVE_PENDIENTE)).texto, TEXTO_CORVEN);
});

test("Visita que trajo un asesor", () => {
  const { destino, sesion, urlWhatsApp } = consultar({ slug: "martina" });

  const esperado = `${TEXTO_CORVEN} [AS:martina]`;
  assert.equal(destino, "/chat");
  assert.equal(JSON.parse(sesion.getItem(CLAVE_PENDIENTE)).texto, esperado);
  // Es el mismo texto que iría por WhatsApp.
  assert.equal(new URL(urlWhatsApp).searchParams.get("text"), esperado);
});

test("Nunca entró al chat web", () => {
  const { destino, sesion, urlWhatsApp } = consultar({ local: almacenFalso() });

  assert.equal(destino, urlWhatsApp);
  assert.equal(new URL(destino).searchParams.get("text"), TEXTO_CORVEN);
  assert.equal(sesion.datos.size, 0);
  assert.equal(sesion.getItem(CLAVE_PENDIENTE), null);
});

test("Recarga el chat", () => {
  const { sesion } = consultar();
  const lectura = () => pendienteParaMandar({ local: conChatAbierto(), sesion, ahora: reloj });

  const primera = lectura();
  const despuesDeRecargar = lectura();

  assert.equal(primera.id, ID);
  assert.equal(despuesDeRecargar.id, primera.id);
  assert.equal(despuesDeRecargar.texto, TEXTO_CORVEN);

  // Solo desaparece cuando el servidor confirma el envío.
  borrarPendiente(sesion);
  assert.equal(lectura(), null);
  assert.equal(sesion.getItem(CLAVE_PENDIENTE), null);
});

test("Consulta vieja o con datos inválidos", () => {
  const casos = {
    "más de 10 minutos": pendienteValido({ hora: AHORA - DIEZ_MINUTOS - 1 }),
    "hora futura": pendienteValido({ hora: AHORA + 1 }),
    "hora no numérica": pendienteValido({ hora: "ahora" }),
    "hora nula": pendienteValido({ hora: null }),
    "texto vacío": pendienteValido({ texto: "" }),
    "texto de más de 4096 caracteres": pendienteValido({ texto: "a".repeat(4097) }),
    "texto que no es texto": pendienteValido({ texto: 12 }),
    "id que no es UUID": pendienteValido({ id: "no-soy-un-uuid" }),
    "sin id": pendienteValido({ id: undefined }),
    "sin credencial": pendienteValido({ credencial: "" }),
    "credencial de más de 4096 caracteres": pendienteValido({ credencial: "c".repeat(4097) }),
    "JSON roto": "{no es json",
    "JSON que no es un objeto": "42",
    "null": "null",
  };

  for (const [motivo, pendiente] of Object.entries(casos)) {
    const sesion = sesionCon(pendiente);
    const local = conChatAbierto(typeof pendiente === "object" && pendiente.credencial?.length > 4096 ? pendiente.credencial : CREDENCIAL);

    assert.equal(pendienteParaMandar({ local, sesion, ahora: reloj }), null, motivo);
    assert.equal(sesion.getItem(CLAVE_PENDIENTE), null, `${motivo}: se descarta`);
  }
});

test("Los límites del pendiente todavía valen", () => {
  const limites = {
    "justo 10 minutos": pendienteValido({ hora: AHORA - DIEZ_MINUTOS }),
    "recién tocado": pendienteValido({ hora: AHORA }),
    "texto de 4096 caracteres": pendienteValido({ texto: "a".repeat(4096) }),
    "UUID en mayúsculas": pendienteValido({ id: OTRO_ID.toUpperCase() }),
  };

  assert.equal(VIGENCIA_PENDIENTE_MS, DIEZ_MINUTOS);
  for (const [motivo, pendiente] of Object.entries(limites)) {
    const sesion = sesionCon(pendiente);
    assert.deepEqual(pendienteParaMandar({ local: conChatAbierto(), sesion, ahora: reloj }), pendiente, motivo);
    assert.ok(sesion.getItem(CLAVE_PENDIENTE), `${motivo}: no se descarta`);
  }
});

test("Otra credencial", () => {
  const sesion = sesionCon(pendienteValido());
  const localOtroEnlace = conChatAbierto("credencial-de-otro-enlace");

  assert.equal(pendienteParaMandar({ local: localOtroEnlace, sesion, ahora: reloj }), null);
  assert.equal(sesion.getItem(CLAVE_PENDIENTE), null);
});

test("Sin credencial guardada ahora el pendiente se descarta", () => {
  const sesion = sesionCon(pendienteValido());

  assert.equal(pendienteParaMandar({ local: almacenFalso(), sesion, ahora: reloj }), null);
  assert.equal(sesion.getItem(CLAVE_PENDIENTE), null);
});

test("Chat que no abre", () => {
  const sesion = sesionCon(pendienteValido());

  // La página mostró el enlace vencido o los 4 números: descarta el pendiente.
  borrarPendiente(sesion);

  // Si después la charla abre, no hay nada que mandar.
  assert.equal(pendienteParaMandar({ local: conChatAbierto(), sesion, ahora: reloj }), null);
});

test("Sin pendiente no hay nada que mandar", () => {
  assert.equal(pendienteParaMandar({ local: conChatAbierto(), sesion: almacenFalso(), ahora: reloj }), null);
});

test("Un almacenamiento que lanza manda a WhatsApp sin romper", () => {
  const localQueTira = consultar({ local: almacenQueTira() });
  assert.equal(localQueTira.destino, localQueTira.urlWhatsApp);

  const sesionQueTira = consultar({ sesion: almacenQueTira() });
  assert.equal(sesionQueTira.destino, sesionQueTira.urlWhatsApp);
});

test("Un almacenamiento que lanza no rompe la lectura ni el borrado", () => {
  assert.equal(pendienteParaMandar({ local: conChatAbierto(), sesion: almacenQueTira(), ahora: reloj }), null);
  assert.equal(pendienteParaMandar({ local: almacenQueTira(), sesion: sesionCon(pendienteValido()), ahora: reloj }), null);
  assert.doesNotThrow(() => borrarPendiente(almacenQueTira()));
});

test("Sin id inyectado se genera un UUID que la validación acepta", () => {
  const sesion = almacenFalso();
  const texto = mensajeConsultaVehiculo(CORVEN, AGENCIA, "");

  const destino = destinoDeConsultar({ texto, urlWhatsApp: "https://wa.me/x", local: conChatAbierto(), sesion, ahora: reloj });

  assert.equal(destino, "/chat");
  assert.ok(pendienteParaMandar({ local: conChatAbierto(), sesion, ahora: reloj }));
});

test("Cada toque genera un id nuevo", () => {
  const ids = [ID, OTRO_ID];
  const primera = consultar({ nuevoId: () => ids[0] });
  const segunda = consultar({ nuevoId: () => ids[1] });

  assert.equal(JSON.parse(primera.sesion.getItem(CLAVE_PENDIENTE)).id, ID);
  assert.equal(JSON.parse(segunda.sesion.getItem(CLAVE_PENDIENTE)).id, OTRO_ID);
});

test("La URL de WhatsApp del auto es la misma de siempre", () => {
  assert.equal(obtenerUrlWhatsAppBotVehiculo(CORVEN, AGENCIA, ""), `https://wa.me/${WHATSAPP_BOT}?text=${encodeURIComponent(TEXTO_CORVEN)}`);
  assert.equal(
    obtenerUrlWhatsAppBotVehiculo(CORVEN, AGENCIA, "martina"),
    `https://wa.me/${WHATSAPP_BOT}?text=${encodeURIComponent(`${TEXTO_CORVEN} [AS:martina]`)}`
  );
});

test("El mensaje del auto usa la ref y, si no hay, el id", () => {
  assert.equal(mensajeConsultaVehiculo(CORVEN, AGENCIA, ""), TEXTO_CORVEN);
  assert.equal(mensajeConsultaVehiculo({ id: 25, brand: "Corven", model: "Energy", year: 2025 }, AGENCIA, ""), TEXTO_CORVEN);
});
