import { test, expect } from "@playwright/test";
import { prepararDatos, prepararApoyoPanel } from "./apoyo/chat-web-datos.mjs";

// El panel del chat web contra el stack local (front :3000, backend :4000 con `npm run dev`): autor y
// canal de cada mensaje, el selector Web/WhatsApp, el aviso fallido, los interruptores y el contador.
// El admin es el que ya existe en la base local. Los clientes y el asesor los crea la prueba y al terminar
// borra solo lo que creó; la configuración del chat web se guarda al empezar y se restaura al terminar.

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const MOTIVO_INTERRUPTOR = "El admin desactivó los envíos por WhatsApp de los asesores";
const MOTIVO_VENTANA = "Pasaron más de 24 h desde el último WhatsApp del cliente";
const AVISO_FALLIDO = "El cliente no fue avisado por WhatsApp";

let datos;
let apoyo;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  datos = await prepararDatos();
  apoyo = await prepararApoyoPanel(datos);
});

test.afterAll(async () => {
  try {
    await apoyo?.limpiar();
  } finally {
    await datos?.limpiar();
  }
});

// Cada prueba arranca con el interruptor de los asesores apagado, salvo que lo prenda ella.
test.beforeEach(async () => {
  await apoyo.ponerConfig("whatsapp_solo_bot", "0");
});

/** Entra al panel con el token (login sin contraseña) y abre la consulta del cliente. */
async function abrirConsulta(page, token, cliente) {
  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), token);
  await page.goto("/admin");
  await page.locator("aside").getByText("Consultas", { exact: true }).click();
  await page.getByPlaceholder("Buscar…").fill(datos.sello);
  await page.getByRole("button", { name: new RegExp(`${datos.sello} ${cliente.etiqueta}(?!\\d)`) }).click();
}

/** `crearCliente` nombra a la persona con un contador; lo leemos de la base para armar el nombre. */
async function nuevoCliente(opciones) {
  const cliente = await datos.crearCliente(opciones);
  await apoyo.volverUtil(cliente.sesionId);
  const ficha = await datos.prisma.clientes.findUnique({ where: { id: cliente.id }, select: { nombre: true } });
  return { ...cliente, etiqueta: ficha.nombre.slice(datos.sello.length + 1) };
}

const etiqueta = (page, texto) => page.getByText(texto, { exact: true });
const canal = (page) => page.getByRole("radiogroup", { name: "Canal" });
// El motivo está dos veces: una copia sr-only (la del aria-describedby) y la visible, aria-hidden.
const motivoVisible = (page, motivo) => canal(page).locator('[aria-hidden="true"]').getByText(motivo);

test("Charla mezclada", async ({ page }) => {
  const martin = await apoyo.crearUsuarioConNombre("Martín Prueba");
  const cliente = await nuevoCliente();
  await apoyo.sembrarMensaje(cliente.id, { direccion: "entrante", mensaje: "Hola, ¿sigue la Hilux?", canal: "whatsapp", hace: 3 });
  await apoyo.sembrarMensaje(cliente.id, { direccion: "saliente", mensaje: "Sí, sigue disponible", canal: "web", pasoNodo: "agente_ia", hace: 2 });
  await apoyo.sembrarMensaje(cliente.id, { direccion: "saliente", mensaje: "Te paso los datos", canal: "web", pasoNodo: "humano", usuarioId: martin, hace: 1 });

  await abrirConsulta(page, apoyo.tokenAdmin, cliente);

  await expect(etiqueta(page, "Cliente · WhatsApp")).toBeVisible();
  await expect(etiqueta(page, "José · Web")).toBeVisible();
  await expect(page.getByText(/Asesor · Martín.+ · Web/)).toBeVisible();
});

test("Mensajes de antes del cambio", async ({ page }) => {
  const cliente = await nuevoCliente();
  // Sin `canal`: la base les pone el valor por defecto (whatsapp), como a los mensajes viejos.
  await apoyo.sembrarMensaje(cliente.id, { direccion: "entrante", mensaje: "Consulta del mes pasado", hace: 24 * 20 });
  await apoyo.sembrarMensaje(cliente.id, { direccion: "saliente", mensaje: "Respuesta del mes pasado", pasoNodo: "agente_ia", hace: 24 * 20 });

  await abrirConsulta(page, apoyo.tokenAdmin, cliente);

  await expect(page.getByText("Respuesta del mes pasado")).toBeVisible();
  await expect(etiqueta(page, "Cliente · WhatsApp")).toHaveCount(1);
  await expect(etiqueta(page, "José · WhatsApp")).toHaveCount(2);
  await expect(page.getByText(/· Web/)).toHaveCount(0);
});

test("Asesor con el interruptor prendido", async ({ page }) => {
  await apoyo.ponerConfig("whatsapp_solo_bot", "1");
  const asesor = await datos.crearAsesor();
  const cliente = await nuevoCliente({ vendedorId: asesor.vendedorId });
  await apoyo.sembrarMensaje(cliente.id, { direccion: "entrante", mensaje: "Estoy escribiendo ahora", canal: "whatsapp", hace: 0.1 });

  await abrirConsulta(page, asesor.token, cliente);

  await expect(canal(page)).toBeVisible();
  await expect(canal(page).getByRole("radio", { name: "Web" })).toBeChecked();
  await expect(canal(page).getByRole("radio", { name: "WhatsApp" })).toBeDisabled();
  await expect(motivoVisible(page, MOTIVO_INTERRUPTOR)).toBeVisible();
  await expect(canal(page).getByRole("radio", { name: "WhatsApp" })).toHaveAccessibleDescription(MOTIVO_INTERRUPTOR);
});

test("Solo escribió en la web", async ({ page }) => {
  const cliente = await nuevoCliente();
  await apoyo.sembrarMensaje(cliente.id, { direccion: "entrante", mensaje: "Te escribí por WhatsApp hace días", canal: "whatsapp", hace: 48 });
  await apoyo.sembrarMensaje(cliente.id, { direccion: "entrante", mensaje: "Ahora escribo por la web", canal: "web", hace: 1 });

  await abrirConsulta(page, apoyo.tokenAdmin, cliente);

  await expect(canal(page).getByRole("radio", { name: "Web" })).toBeChecked();
  await expect(canal(page).getByRole("radio", { name: "Web" })).toBeEnabled();
  await expect(canal(page).getByRole("radio", { name: "WhatsApp" })).toBeDisabled();
  await expect(motivoVisible(page, MOTIVO_VENTANA)).toBeVisible();
  await expect(canal(page).getByRole("radio", { name: "WhatsApp" })).toHaveAccessibleDescription(MOTIVO_VENTANA);
});

test("Falla el aviso", async ({ page }) => {
  const cliente = await nuevoCliente();
  await apoyo.sembrarMensaje(cliente.id, { direccion: "entrante", mensaje: "Hola, quiero info", canal: "web", hace: 0.1 });

  // Se simula la respuesta del backend: el pedido real intentaría el aviso por Meta, y esta prueba no
  // llama a Meta. Hay que contestar también el preflight, porque el front (:3000) le pega a otro origen (:4000).
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await page.route("**/api/consultas/*/mensaje", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const { texto } = route.request().postDataJSON();
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: cors,
      body: JSON.stringify({
        ok: true,
        data: { ok: true, mensaje: { id: 0, mensaje: texto }, aviso: "fallo", avisado: false, advertencia: AVISO_FALLIDO },
      }),
    });
  });

  await abrirConsulta(page, apoyo.tokenAdmin, cliente);
  await page.locator("textarea").fill("Te respondo por la web");
  await page.getByRole("button", { name: "Enviar" }).click();

  await expect(page.getByRole("status").filter({ hasText: AVISO_FALLIDO })).toBeVisible();
});

/** Entra a la parte "Chat web" de Configuración, pasando por el índice. */
async function abrirChatWeb(page) {
  await page.locator("aside").getByText("Configuración", { exact: true }).click();
  await page.getByRole("navigation", { name: "Secciones de Configuración" }).getByRole("button", { name: /^Chat web/ }).click();
  return page.getByRole("switch", { name: "Chat web (túnel)" });
}

/** Abre Configuración y devuelve el interruptor del túnel. */
async function abrirInterruptorDelTunel(page) {
  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), apoyo.tokenAdmin);
  await page.goto("/admin");
  return abrirChatWeb(page);
}

test("Se apaga por un problema", async ({ page }) => {
  // Parte de túnel prendido: si estaba apagado, lo prende con el PUT del admin.
  const prender = await fetch(`${API}/api/chat-web/config`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apoyo.tokenAdmin}` },
    body: JSON.stringify({ chatWebActivo: true }),
  });
  expect(prender.status, "el backend local necesita CHAT_WEB_SECRETO y CHAT_WEB_URL para prender el túnel").toBe(200);

  const interruptor = await abrirInterruptorDelTunel(page);
  await expect(interruptor).toBeChecked();

  // Apagar el túnel pide confirmación: se acepta (Playwright cancela los diálogos si nadie los atiende).
  page.once("dialog", (dialogo) => dialogo.accept());
  const guardado = page.waitForResponse((r) => r.url().includes("/api/chat-web/config") && r.request().method() === "PUT");
  await interruptor.click();
  expect((await guardado).status()).toBe(200);
  await expect(interruptor).not.toBeChecked();

  await page.reload();
  await expect(await abrirChatWeb(page)).not.toBeChecked();
  const fila = await datos.prisma.configuracion.findUnique({ where: { clave: "chat_web_activo" } });
  expect(fila?.valor).toBe("0");
});

test("Mes con túnel", async ({ page }) => {
  const respuesta = await fetch(`${API}/api/ia/gasto`, { headers: { Authorization: `Bearer ${apoyo.tokenAdmin}` } });
  expect(respuesta.status).toBe(200);
  const { whatsapp } = (await respuesta.json()).data;

  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), apoyo.tokenAdmin);
  await page.goto("/admin/limites");

  await expect(page.getByText("Estimación").first()).toBeVisible();
  await expect(page.getByText(whatsapp.nota, { exact: true })).toBeVisible();
  const numero = (n) => Number(n).toLocaleString("es-AR");
  const contador = await page.getByText(/mensajes? de WhatsApp \(/).textContent();
  expect(contador).toContain(`${numero(whatsapp.enviados)} mensaje`);
  expect(contador).toContain(`(${numero(whatsapp.plantillas)} plantilla`);
  expect(contador).toContain(`${numero(whatsapp.web)} por la web`);
});

test("El panel no ofrece cortar", async ({ page }) => {
  const cliente = await nuevoCliente();
  await apoyo.sembrarMensaje(cliente.id, { direccion: "entrante", mensaje: "Quiero ver la charla sin corte", canal: "web", hace: 1 });

  await abrirConsulta(page, apoyo.tokenAdmin, cliente);

  await expect(page.getByText("Quiero ver la charla sin corte")).toBeVisible();
  await expect(page.getByRole("button", { name: /Cortar chat web/ })).toHaveCount(0);
});
