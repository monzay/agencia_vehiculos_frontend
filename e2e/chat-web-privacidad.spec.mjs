import { test, expect } from "@playwright/test";
import { prepararDatos, TEXTO_JOSE, telefonoCompleto, telefonoEquivocado, codigoInventado } from "./apoyo/chat-web-datos.mjs";

// Las pantallas de privacidad del chat web contra el stack local (front :3000, backend :4000 con
// CHAT_WEB_SECRETO). No llaman a José: solo entrar, verificar y los 401. Crea sus propios clientes
// y accesos y al terminar borra solo lo que creó.

const TEXTO_VENCIDO = "Este enlace venció. Escribinos por WhatsApp y te mandamos uno nuevo.";
const TEXTO_NO_COINCIDE = "Esos números no coinciden. Probá de nuevo.";
const TEXTO_PEDIDO = "Para entrar, escribí tu número de celular, sin el +54 (por ejemplo, 388 412 3456)";
const TEXTO_SEGUIR = "Quiero seguir con mi consulta";
const TEXTO_SEGUIR_CODIFICADO = "text=Quiero%20seguir%20con%20mi%20consulta";
const ESPERA_401_MS = 10_000;

let datos;

test.use({ viewport: { width: 390, height: 844 } });
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  datos = await prepararDatos();
});

test.afterAll(async () => {
  await datos?.limpiar();
});

const campoDeNumeros = (page) => page.getByLabel("Número de celular");
const botonConfirmar = (page) => page.getByRole("button", { name: "Entrar" });
const textoVencido = (page) => page.getByText(TEXTO_VENCIDO, { exact: true });
const accesosVigentes = (clienteId) => datos.prisma.chat_web_accesos.count({ where: { cliente_id: clienteId, deleted_at: null } });

/** Escribe el número de celular, entra y espera la respuesta del backend. */
async function confirmar(page, numero) {
  const respuesta = page.waitForResponse((r) => r.url().includes("/api/chat/verificar") && r.request().method() === "POST");
  await campoDeNumeros(page).fill(numero);
  await botonConfirmar(page).click();
  return respuesta;
}

/** Abre el chat con un enlace sin abrir: queda en /chat con la charla a la vista. */
async function abrirChatConEnlaceNuevo(page, clienteId) {
  const codigo = await datos.crearAcceso(clienteId);
  await page.goto(`/chat/${codigo}`);
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByText(TEXTO_JOSE)).toBeVisible();
}

test("El enlace se reenvió", async ({ page }) => {
  const cliente = await datos.crearCliente();
  const codigo = await datos.crearAcceso(cliente.id, { reclamado: true });

  await page.goto(`/chat/${codigo}`);

  await expect(page.getByText(TEXTO_PEDIDO)).toBeVisible();
  await expect(campoDeNumeros(page)).toBeVisible();
  await expect(botonConfirmar(page)).toBeDisabled();
});

test("Acierta", async ({ page }) => {
  const cliente = await datos.crearCliente();
  const codigo = await datos.crearAcceso(cliente.id, { reclamado: true });
  await page.goto(`/chat/${codigo}`);

  await confirmar(page, telefonoCompleto(cliente.telefono));

  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByText(TEXTO_JOSE)).toBeVisible();
});

test("Enlace vencido", async ({ page }) => {
  const cliente = await datos.crearCliente();
  const codigo = await datos.crearAcceso(cliente.id, { vencido: true });

  await page.goto(`/chat/${codigo}`);

  await expect(textoVencido(page)).toBeVisible();
  const boton = page.getByRole("link", { name: TEXTO_SEGUIR });
  await expect(boton).toBeVisible();
  const href = await boton.getAttribute("href");
  expect(href.startsWith("https://wa.me/")).toBe(true);
  expect(href).toContain(TEXTO_SEGUIR_CODIFICADO);
  expect(href).not.toContain("[AS:");
});

test("Código inventado", async ({ page }) => {
  await page.goto(`/chat/${codigoInventado()}`);

  await expect(textoVencido(page)).toBeVisible();
  await expect(page.getByRole("link", { name: TEXTO_SEGUIR })).toBeVisible();
});

test("Cinco errores", async ({ page }) => {
  const cliente = await datos.crearCliente();
  const codigo = await datos.crearAcceso(cliente.id, { reclamado: true });
  await page.goto(`/chat/${codigo}`);
  const equivocados = telefonoEquivocado(cliente.telefono);

  for (let intento = 1; intento <= 4; intento += 1) {
    await confirmar(page, equivocados);
    await expect(page.getByRole("alert").filter({ hasText: TEXTO_NO_COINCIDE })).toBeVisible();
    await expect(campoDeNumeros(page)).toHaveValue("");
  }
  await confirmar(page, equivocados);

  await expect(textoVencido(page)).toBeVisible();
  expect(await accesosVigentes(cliente.id)).toBe(0);
  const acceso = await datos.prisma.chat_web_accesos.findFirst({ where: { cliente_id: cliente.id }, select: { deleted_at: true } });
  expect(acceso.deleted_at).not.toBeNull();
});

test("Ficha sin teléfono", async ({ page }) => {
  const cliente = await datos.crearCliente({ conTelefono: false });
  const codigo = await datos.crearAcceso(cliente.id, { reclamado: true });
  await page.goto(`/chat/${codigo}`);

  await confirmar(page, "388 123-4567");

  await expect(textoVencido(page)).toBeVisible();
});

test("Acceso dado de baja", async ({ page }) => {
  const cliente = await datos.crearCliente();
  await abrirChatConEnlaceNuevo(page, cliente.id);

  const lectura401 = page.waitForResponse((r) => r.url().includes("/api/chat/mensajes") && r.request().method() === "GET" && r.status() === 401, { timeout: ESPERA_401_MS });
  await datos.prisma.chat_web_accesos.updateMany({ where: { cliente_id: cliente.id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
  await lectura401;

  await expect(textoVencido(page)).toBeVisible({ timeout: ESPERA_401_MS });
});
