import { test, expect } from "@playwright/test";
import { prepararDatos, TEXTO_JOSE, ultimos4, digitosEquivocados, codigoInventado } from "./apoyo/chat-web-datos.mjs";

// Las pantallas de privacidad del chat web contra el stack local (front :3000, backend :4000 con
// CHAT_WEB_SECRETO). No llaman a José: solo entrar, verificar y los 401. Crea sus propios clientes
// y accesos y al terminar borra solo lo que creó.

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const TEXTO_VENCIDO = "Este enlace venció. Escribinos por WhatsApp y te mandamos uno nuevo.";
const TEXTO_NO_COINCIDE = "Esos números no coinciden. Probá de nuevo.";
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

const campoDeNumeros = (page) => page.getByLabel("Últimos 4 números del teléfono");
const botonConfirmar = (page) => page.getByRole("button", { name: "Confirmar" });
const textoVencido = (page) => page.getByText(TEXTO_VENCIDO, { exact: true });
const accesosVigentes = (clienteId) => datos.prisma.chat_web_accesos.count({ where: { cliente_id: clienteId, deleted_at: null } });

/** Escribe 4 números, confirma y espera la respuesta del backend. */
async function confirmar(page, digitos) {
  const respuesta = page.waitForResponse((r) => r.url().includes("/api/chat/verificar") && r.request().method() === "POST");
  await campoDeNumeros(page).fill(digitos);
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

  await expect(page.getByText("Para seguir, escribí los últimos 4 números de tu teléfono.")).toBeVisible();
  await expect(campoDeNumeros(page)).toBeVisible();
  await expect(botonConfirmar(page)).toBeDisabled();
});

test("Acierta", async ({ page }) => {
  const cliente = await datos.crearCliente();
  const codigo = await datos.crearAcceso(cliente.id, { reclamado: true });
  await page.goto(`/chat/${codigo}`);

  await confirmar(page, ultimos4(cliente.telefono));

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
  const equivocados = digitosEquivocados(cliente.telefono);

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

  await confirmar(page, "1234");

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

test("El cliente avisa que el enlace lo abrió otro", async ({ page, request }) => {
  const asesor = await datos.crearAsesor();
  const cliente = await datos.crearCliente({ vendedorId: asesor.vendedorId });
  await abrirChatConEnlaceNuevo(page, cliente.id);
  expect(await accesosVigentes(cliente.id)).toBeGreaterThan(0);

  const corte = await request.post(`${API}/api/chat-web/consultas/${cliente.sesionId}/cortar`, { headers: { Authorization: `Bearer ${asesor.token}` } });
  expect(corte.ok()).toBe(true);

  await expect(textoVencido(page)).toBeVisible({ timeout: ESPERA_401_MS });
  expect(await accesosVigentes(cliente.id)).toBe(0);
});
