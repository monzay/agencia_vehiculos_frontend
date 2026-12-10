import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { levantarAnthropicFalso } from "./apoyo/anthropic-falso.mjs";

// El chat web de punta a punta contra el stack local: front en :3000, backend en :4000 arrancado con
// ANTHROPIC_BASE_URL=http://127.0.0.1:4599 (la IA simulada que levanta este archivo) y CHAT_WEB_SECRETO.
// Crea su propio cliente con teléfono inventado y al terminar borra solo lo que creó.

const BACKEND = new URL("../../backend/", import.meta.url);
const CAPTURA = fileURLToPath(new URL("openspec/changes/chat-web-whatsapp/capturas/chat-web.png", BACKEND));
const SELLO_N = Number(String(Date.now()).slice(-6));
const SELLO = `E2E-CHAT-${SELLO_N}`;
const TELEFONO = String(3880000000 + SELLO_N);
const DIAS_30_MS = 30 * 24 * 60 * 60 * 1000;
const BLOB_PUBLICO = /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//;
const PNG_CHICO = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const TEXTO_CLIENTE = "Hola, quiero info de la camioneta";
const TEXTO_JOSE = "¡Hola! Soy José, de Ortega Automotores 👋 ¿Qué te gustaría saber?";

let prisma;
let anthropicFalso;
let crearCodigo;
let clienteId;

test.use({ viewport: { width: 390, height: 844 } });
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  process.loadEnvFile(new URL(".env", BACKEND));
  if (new URL(process.env.DATABASE_URL).hostname !== "localhost") {
    throw new Error("Esta prueba solo corre contra la base local");
  }
  ({ prisma } = await import(new URL("src/lib/prisma.js", BACKEND).href));
  ({ crearCodigo } = await import(new URL("src/modulos/chat-web/dominio/enlace.js", BACKEND).href));
  anthropicFalso = await levantarAnthropicFalso({ puerto: 4599 });

  const ahora = new Date();
  const cliente = await prisma.clientes.create({ data: { nombre: SELLO, telefono: TELEFONO, canal: "whatsapp" } });
  clienteId = cliente.id;
  await prisma.cliente_canales.create({ data: { cliente_id: clienteId, canal: "whatsapp", identificador: `54${TELEFONO}` } });
  await prisma.chat_estado.create({ data: { cliente_id: clienteId, sesion_inicio: ahora } });
  await prisma.historial_mensajes.create({ data: { cliente_id: clienteId, direccion: "entrante", mensaje: TEXTO_CLIENTE, canal: "whatsapp" } });
  await prisma.historial_mensajes.create({
    data: { cliente_id: clienteId, direccion: "saliente", mensaje: TEXTO_JOSE, paso_nodo: "agente_ia", canal: "whatsapp" },
  });
});

test.afterAll(async () => {
  try {
    if (prisma && clienteId) {
      await prisma.ia_consumos.deleteMany({ where: { cliente_id: clienteId } });
      await prisma.historial_mensajes.deleteMany({ where: { cliente_id: clienteId } });
      await prisma.chat_web_accesos.deleteMany({ where: { cliente_id: clienteId } });
      await prisma.cliente_canales.deleteMany({ where: { cliente_id: clienteId } });
      await prisma.chat_estado.deleteMany({ where: { cliente_id: clienteId } });
      await prisma.clientes.deleteMany({ where: { id: clienteId } });
    }
  } finally {
    await prisma?.$disconnect();
    await anthropicFalso?.cerrar();
  }
});

/** Un enlace nuevo sin abrir para el cliente de la prueba. */
async function crearAcceso() {
  const { codigo, hash } = crearCodigo();
  await prisma.chat_web_accesos.create({ data: { cliente_id: clienteId, token_hash: hash, vence_at: new Date(Date.now() + DIAS_30_MS) } });
  return codigo;
}

/** Abre el chat como lo haría el celular del cliente: entra con un enlace nuevo y queda en /chat. */
async function abrirChat(page) {
  await page.route(/^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//, (ruta) => ruta.fulfill({ status: 200, contentType: "image/png", body: PNG_CHICO }));
  const codigo = await crearAcceso();
  await page.goto(`/chat/${codigo}`);
  await page.waitForURL(/\/chat$/);
  await expect(page.getByText(TEXTO_JOSE)).toBeVisible();
  return codigo;
}

function escribirYEnviar(page, texto) {
  const respuesta = page.waitForResponse((r) => r.url().includes("/api/chat/mensajes") && r.request().method() === "POST", { timeout: 30_000 });
  return page.getByPlaceholder("Escribí un mensaje").fill(texto).then(async () => {
    await page.getByRole("button", { name: "Enviar mensaje" }).click();
    return respuesta;
  });
}

const ultimoIdDelHistorial = async () => {
  const fila = await prisma.historial_mensajes.findFirst({ where: { cliente_id: clienteId }, orderBy: { id: "desc" }, select: { id: true } });
  return fila?.id ?? 0n;
};

test("El cliente toca el botón", async ({ page }) => {
  const codigo = await crearAcceso();
  await page.route(/^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//, (ruta) => ruta.fulfill({ status: 200, contentType: "image/png", body: PNG_CHICO }));

  await page.goto(`/chat/${codigo}`);

  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByText(TEXTO_CLIENTE)).toBeVisible();
  await expect(page.getByText(TEXTO_JOSE)).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByText(TEXTO_CLIENTE)).toBeVisible();
  await expect(page.getByText(TEXTO_JOSE)).toBeVisible();

  mkdirSync(dirname(CAPTURA), { recursive: true });
  await page.screenshot({ path: CAPTURA });
});

test("Pregunta por la financiación", async ({ page }) => {
  await abrirChat(page);
  const antes = await ultimoIdDelHistorial();
  const pedidosAntes = anthropicFalso.pedidos.length;

  await escribirYEnviar(page, "¿en cuántas cuotas?");

  await expect(page.getByText(/planes en 12, 18 y 24 cuotas/)).toBeVisible({ timeout: 20_000 });
  const pedidosNuevos = anthropicFalso.pedidos.slice(pedidosAntes);
  expect(pedidosNuevos.some((p) => p.metodo === "POST" && p.ruta === "/v1/messages")).toBe(true);
  const porWhatsapp = await prisma.historial_mensajes.count({
    where: { cliente_id: clienteId, id: { gt: antes }, direccion: "saliente", canal: "whatsapp" },
  });
  expect(porWhatsapp).toBe(0);
});

test("José manda las fotos de la ref 13", async ({ page }) => {
  // El nombre es el del escenario; la ref real es la del primer auto disponible con fotos del Blob público
  // (hoy en la base local es la ref 1), porque la ref 13 puede no existir en esta base.
  const { fotosPublicas, whereDisponible } = await import(new URL("src/agente/auto-publico.js", BACKEND).href);
  const autos = await prisma.autos.findMany({ where: whereDisponible(), orderBy: { id: "asc" }, select: { ref: true, fotos_json: true } });
  const auto = autos.find((a) => fotosPublicas(a, "").some((url) => BLOB_PUBLICO.test(url)));
  if (!auto) throw new Error("No hay ningún auto disponible con fotos del Blob público en la base local");

  await prisma.historial_mensajes.create({
    data: { cliente_id: clienteId, direccion: "saliente", mensaje: "Te paso las fotos 📸", paso_nodo: "agente_ia", fotos_ref: auto.ref, canal: "web" },
  });
  await abrirChat(page);

  await expect(page.getByText("Te paso las fotos 📸")).toBeVisible();
  await expect(page.locator('img[alt="Foto del auto"]').first()).toBeVisible();
  await expect(page.locator(`a[href="/catalogo/${auto.ref}"]`)).toBeVisible();
  await expect(page.getByText("Ver todas las fotos")).toHaveCount(0);
});

test("El cliente mandó la foto de su usado", async ({ page }) => {
  await abrirChat(page);
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]), Buffer.alloc(64, 1), Buffer.from([0xff, 0xd9])]);
  const respuesta = page.waitForResponse((r) => r.url().includes("/api/chat/mensajes") && r.request().method() === "POST", { timeout: 30_000 });

  await page.locator('input[type="file"]').setInputFiles({ name: "e2e-foto-usado.jpg", mimeType: "image/jpeg", buffer: jpg });
  expect((await respuesta).status()).toBeLessThan(300);

  const lectura = page.waitForResponse((r) => /\/api\/chat\/mensajes\?desde=0(&|$)/.test(r.url()) && r.request().method() === "GET", { timeout: 30_000 });
  await page.reload();
  const cuerpo = await (await lectura).json();
  const crudo = JSON.stringify(cuerpo);
  const delCliente = cuerpo.mensajes.filter((m) => m.autor === "cliente" && m.texto === "📷 Foto");
  expect(delCliente.length).toBeGreaterThan(0);
  for (const mensaje of delCliente) expect(mensaje.fotos).toBeNull();
  for (const prohibido of [jpg.toString("base64"), "data:", "e2e-foto-usado"]) {
    expect(crudo).not.toContain(prohibido);
  }
  // Las fotos del auto de José (test 3) sí traen URL del Blob; las del cliente, nunca.
  expect(JSON.stringify(delCliente)).not.toContain(".public.blob.vercel-storage.com");

  await expect(page.getByText("📷 Foto", { exact: true }).first()).toBeVisible();
  await expect(page.locator('img[src^="data:"], img[src^="blob:"], img[src*="e2e-foto-usado"]')).toHaveCount(0);
});

test("Llega un mensaje del asesor", async ({ page }) => {
  await abrirChat(page);

  await prisma.historial_mensajes.create({
    data: { cliente_id: clienteId, direccion: "saliente", mensaje: "Te escribo yo para coordinar la visita", paso_nodo: "humano", canal: "web" },
  });

  await expect(page.getByText("Te escribo yo para coordinar la visita")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Asesor de Ortega Automotores")).toHaveCount(0);
  await expect(page.locator("li").filter({ hasText: "Te escribo yo para coordinar la visita" })).toContainText("Ortega Automotores:");
});

test("Un mensaje con HTML", async ({ page }) => {
  const dialogos = [];
  page.on("dialog", (dialogo) => {
    dialogos.push(dialogo.message());
    dialogo.dismiss();
  });
  await abrirChat(page);
  const html = "<img src=x onerror=alert(1)>";

  await escribirYEnviar(page, html);

  await expect(page.getByText(html, { exact: true }).first()).toBeVisible();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(dialogos).toEqual([]);
});

test("José pasa el catálogo", async ({ page }) => {
  const texto = "Tenemos más opciones en el catálogo completo:";
  const direccion = "http://localhost:3000/catalogo";
  await prisma.historial_mensajes.create({
    data: { cliente_id: clienteId, direccion: "saliente", mensaje: `${texto} ${direccion}`, paso_nodo: "agente_ia", canal: "web" },
  });
  await abrirChat(page);

  // Saliente sin usuario_id: el autor es José, no el asesor.
  const burbujaDeJose = page.locator("li").filter({ hasText: "Ortega Automotores:" }).filter({ hasText: texto });
  await expect(burbujaDeJose).toHaveCount(1);
  const enlace = burbujaDeJose.getByRole("link", { name: direccion });
  await expect(enlace).toBeVisible();
  await expect(enlace).toHaveAttribute("href", "/catalogo");

  await enlace.click();
  await expect(page).toHaveURL("http://localhost:3000/catalogo");
});

test("El cliente escribe una dirección", async ({ page }) => {
  await abrirChat(page);
  const texto = "Mi consulta: http://localhost:3000/catalogo";

  await escribirYEnviar(page, texto);

  const burbuja = page.locator("li").filter({ hasText: "Vos:" }).filter({ hasText: texto });
  await expect(burbuja).toHaveCount(1);
  await expect(burbuja.getByText(texto, { exact: true })).toBeVisible();
  await expect(burbuja.locator("a")).toHaveCount(0);
});

test("Encabezados de /chat", async ({ page, request, baseURL }) => {
  const respuesta = await request.get("/chat/abc");
  const encabezados = respuesta.headers();
  expect(encabezados["x-robots-tag"]).toContain("noindex");
  expect(encabezados["referrer-policy"]).toBe("no-referrer");
  expect(encabezados["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(encabezados["permissions-policy"]).toContain("microphone=(self)");

  const scriptsAjenos = [];
  const origenPropio = new URL(baseURL).origin;
  page.on("request", (pedido) => {
    if (pedido.resourceType() === "script" && new URL(pedido.url()).origin !== origenPropio) scriptsAjenos.push(pedido.url());
  });
  await abrirChat(page);
  expect(scriptsAjenos).toEqual([]);
});

// "Consultar" con el chat web abierto: usa un auto publicado que ya está en la base local (no crea autos).
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function autoPublicado(request) {
  const { data } = await (await request.get(`${API}/api/vehiculos`)).json();
  const auto = data.find((a) => a.ref && a.brand && a.model && a.year);
  if (!auto) throw new Error("No hay ningún auto publicado en la base local: haría falta publicar uno desde el panel (sin crear filas a mano)");
  return auto;
}

/** El nombre que muestra la web: el de `ubicacion` y, si no hay, el de respaldo (igual que useNombreAgencia). */
async function nombreDeLaAgencia(request) {
  const { data } = await (await request.get(`${API}/api/ubicacion`)).json();
  return data?.nombre?.trim() || "ORTEGA AUTOMOTORES";
}

const saludoDeConsulta = (agencia) => `Hola ${agencia}! Estoy interesado en el `;
const textoDeConsulta = (auto, agencia) => `${saludoDeConsulta(agencia)}${auto.brand} ${auto.model} ${auto.year}. ¿Podrían darme más información? (REF #${auto.ref})`;

/** Cuenta ventanas nuevas que abre la pestaña (window.open) mientras dura la prueba. */
function contarVentanasNuevas(page) {
  const ventanas = [];
  page.context().on("page", (nueva) => ventanas.push(nueva.url()));
  page.on("popup", (nueva) => ventanas.push(nueva.url()));
  return ventanas;
}

/** Entrantes web de la prueba con exactamente ese texto, desde un punto del historial. */
const entrantesWeb = (desde, texto) =>
  prisma.historial_mensajes.count({
    where: { cliente_id: clienteId, id: { gt: desde }, direccion: "entrante", canal: "web", mensaje: texto },
  });

// `enPantallaAntes`: burbujas con ese mismo texto que el chat ya mostraba de consultas anteriores del mismo cliente.
async function verificarEnvioUnico(page, desde, texto, enPantallaAntes = 0) {
  await expect(page).toHaveURL(/\/chat$/);
  const burbuja = page.locator("li").filter({ hasText: "Vos:" }).filter({ has: page.getByText(texto, { exact: true }) });
  await expect(burbuja).toHaveCount(enPantallaAntes + 1, { timeout: 20_000 });
  await expect.poll(() => entrantesWeb(desde, texto), { timeout: 20_000 }).toBe(1);
  // Un momento más: si hubiera un segundo envío, ya habría llegado.
  await page.waitForTimeout(2000);
  expect(await entrantesWeb(desde, texto)).toBe(1);
}

test("Consulta un auto desde el catálogo que le pasó José", async ({ page, request }) => {
  const auto = await autoPublicado(request);
  const texto = textoDeConsulta(auto, await nombreDeLaAgencia(request));
  await abrirChat(page);
  const ventanas = contarVentanasNuevas(page);
  const desde = await ultimoIdDelHistorial();

  // Hoy las tarjetas del catálogo solo traen "Ver": el "Consultar" del catálogo está en la ficha a la que llevan.
  await page.goto("/catalogo");
  await page.locator(`a[href="/catalogo/${auto.ref}"]`).filter({ hasText: "Ver" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/catalogo/${auto.ref}$`));
  await page.getByRole("button", { name: "Consultar por WhatsApp" }).click();

  await verificarEnvioUnico(page, desde, texto);
  expect(ventanas).toEqual([]);

  // Recarga el chat: el pendiente ya se borró (o, si no, lleva el mismo id): sigue habiendo un solo entrante.
  await page.reload();
  await expect(page.getByText(texto, { exact: true }).first()).toBeVisible();
  await page.waitForTimeout(5000);
  expect(await entrantesWeb(desde, texto)).toBe(1);
});

test("Consulta desde la ficha o la portada", async ({ page, request }) => {
  const auto = await autoPublicado(request);
  const agencia = await nombreDeLaAgencia(request);
  const texto = textoDeConsulta(auto, agencia);
  await abrirChat(page);
  const ventanas = contarVentanasNuevas(page);

  // Ficha del auto.
  const desdeFicha = await ultimoIdDelHistorial();
  const yaEnPantalla = await entrantesWeb(0n, texto);
  await page.goto(`/catalogo/${auto.ref}`);
  await page.getByRole("button", { name: "Consultar por WhatsApp" }).click();
  await verificarEnvioUnico(page, desdeFicha, texto, yaEnPantalla);

  // La tarjeta de la portada (components/home/tarjeta-vehiculo.jsx) hoy no está montada en ninguna página:
  // la portada viva (`/`) usa components/inicio, cuyas tarjetas solo traen "Ver". Queda cubierta por los unitarios.
  expect(ventanas).toEqual([]);
});

const CLAVE_PENDIENTE = "chat-web-consulta-pendiente";
const TEXTO_PENDIENTE = "Hola, quiero info del auto REF-4321";

/** Un celular sin credencial abre un enlace ya reclamado y, antes, dejó un "Consultar" de hace `edadMs`. */
async function abrirEnlaceReclamadoConPendiente(browser, edadMs) {
  const { codigo, hash } = crearCodigo();
  await prisma.chat_web_accesos.create({
    data: { cliente_id: clienteId, token_hash: hash, vence_at: new Date(Date.now() + DIAS_30_MS), reclamado_at: new Date() },
  });
  const contexto = await browser.newContext({ baseURL: "http://localhost:3000" });
  // WhatsApp no se visita de verdad: la navegación se responde acá.
  await contexto.route(/^https:\/\/wa\.me\//, (ruta) => ruta.fulfill({ status: 200, contentType: "text/html", body: "<title>WhatsApp falso</title>" }));
  const pagina = await contexto.newPage();
  await pagina.addInitScript(
    ({ clave, texto, edad }) => {
      if (sessionStorage.getItem("sembrado")) return;
      sessionStorage.setItem("sembrado", "1");
      sessionStorage.setItem(clave, JSON.stringify({ texto, id: "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b", credencial: "x", hora: Date.now() - edad }));
    },
    { clave: CLAVE_PENDIENTE, texto: TEXTO_PENDIENTE, edad: edadMs }
  );
  return { contexto, pagina, codigo };
}

test("Con el teléfono a pedir, Consultar va a WhatsApp", async ({ browser }) => {
  const { contexto, pagina, codigo } = await abrirEnlaceReclamadoConPendiente(browser, 60 * 1000);
  try {
    await pagina.goto(`/chat/${codigo}`);
    await pagina.waitForURL(/^https:\/\/wa\.me\//, { timeout: 20_000 });
    const url = new URL(pagina.url());
    expect(url.searchParams.get("text")).toBe(TEXTO_PENDIENTE);
    expect(url.searchParams.get("text")).toContain("REF-4321");

    // Vuelve al sitio en la misma pestaña: el pendiente ya se borró.
    await pagina.goto("/catalogo");
    expect(await pagina.evaluate((clave) => sessionStorage.getItem(clave), CLAVE_PENDIENTE)).toBeNull();
  } finally {
    await contexto.close();
  }
});

test("Con el teléfono a pedir y un pendiente viejo, se muestra la pantalla y se descarta", async ({ browser }) => {
  const { contexto, pagina, codigo } = await abrirEnlaceReclamadoConPendiente(browser, 11 * 60 * 1000);
  try {
    await pagina.goto(`/chat/${codigo}`);
    await expect(pagina.getByText(/número de celular/i).first()).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => pagina.evaluate((clave) => sessionStorage.getItem(clave), CLAVE_PENDIENTE)).toBeNull();
    expect(pagina.url()).toContain("/chat/");
  } finally {
    await contexto.close();
  }
});
