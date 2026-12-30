import { test, expect } from "@playwright/test";
import { elegirOpcion, grupoDeOpciones, opcionDe } from "./apoyo/configuracion-simulada.mjs";

// Tarjeta "Condiciones de venta" de Configuración, contra el stack local. Guarda el estado que
// había por la API al empezar y lo restaura al terminar, así la base local queda como estaba.
// No crea usuarios: el test del asesor usa uno activo que ya exista (Configuración es solo del admin).

const BACKEND = new URL("../../backend/", import.meta.url);
const API = "http://localhost:4000/api/condiciones-venta";

let prisma;
let tokenAdmin;
let tokenAsesor = null;
let original = null;

const VACIO = {
  trabajaBancos: null, bancos: [], trabajaFinancieras: null, financieras: [],
  tiposCuota: null, garantia: null, garantiaDetalle: null, recibeUsados: null, usadosDetalle: null,
  aceptaTarjetas: null, tarjetas: [], aceptaCheques: null, cheques: [],
  aceptaEfectivo: null, aceptaTransferencia: null, aceptaDolares: null,
};

test.describe.configure({ mode: "serial" });

// Cada test deja la base en el estado que necesita, sin depender de lo que dejó otro.
const preparar = (cambios = {}) => guardar(tokenAdmin, { ...VACIO, ...cambios });

// Cuenta los PUT a /api/condiciones-venta que sale la página.
function contarPut(page) {
  const puts = [];
  page.on("request", (r) => {
    if (r.method() === "PUT" && r.url().includes("/api/condiciones-venta")) puts.push(r.url());
  });
  return puts;
}

const cabeceras = (token) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });

async function leer(token) {
  const respuesta = await fetch(API, { headers: cabeceras(token) });
  expect(respuesta.status).toBe(200);
  return (await respuesta.json()).data;
}

async function guardar(token, estado) {
  const respuesta = await fetch(API, { method: "PUT", headers: cabeceras(token), body: JSON.stringify(estado) });
  expect(respuesta.status).toBe(200);
}

// Pasa por el índice de Configuración hasta la parte pedida: es una región con nombre; sus opciones, campos y
// botones se buscan por label accesible, y "Guardar" es el de la barra de abajo.
async function abrirConfiguracion(page, token, parte) {
  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), token);
  await page.goto("/admin");
  await page.locator("aside").getByText("Configuración", { exact: true }).click();
  await page.getByRole("navigation", { name: "Secciones de Configuración" }).getByRole("button", { name: new RegExp(`^${parte}`) }).click();
  const tarjeta = page.getByRole("region", { name: parte });
  await expect(tarjeta).toBeVisible();
  return tarjeta;
}

const botonGuardar = (tarjeta) => tarjeta.getByRole("button", { name: "Guardar", exact: true });

// La tecla se suelta recién cuando la opción quedó marcada: Radix mueve el foco un instante después
// y solo marca si la flecha sigue apretada (con `press` se suelta antes).
async function flechaDerecha(page, destino) {
  await page.keyboard.down("ArrowRight");
  await expect(destino).toBeChecked();
  await page.keyboard.up("ArrowRight");
}

// Playwright exige que el primer argumento sea un patrón de objeto, aunque esté vacío.
// eslint-disable-next-line no-empty-pattern
test.beforeAll(async ({}, testInfo) => {
  const { hostname } = new URL(testInfo.project.use.baseURL ?? "http://sin-baseurl");
  if (!["localhost", "127.0.0.1"].includes(hostname)) {
    throw new Error(`Esta prueba solo corre contra localhost o 127.0.0.1, no contra ${hostname}`);
  }
  process.loadEnvFile(new URL(".env", BACKEND));
  if (new URL(process.env.DATABASE_URL).hostname !== "localhost") {
    throw new Error("Esta prueba solo corre contra la base local");
  }
  ({ prisma } = await import(new URL("src/lib/prisma.js", BACKEND).href));
  const { firmarToken } = await import(new URL("src/lib/auth.js", BACKEND).href);

  const admin = await prisma.usuarios.findFirst({
    where: { rol: "admin", activo: true, deleted_at: null },
    select: { id: true, rol: true, nombre: true },
  });
  const asesor = await prisma.usuarios.findFirst({
    where: { rol: "asesor", activo: true, deleted_at: null },
    select: { id: true, rol: true, nombre: true },
  });
  tokenAdmin = firmarToken(admin);
  tokenAsesor = asesor ? firmarToken(asesor) : null;

  original = await leer(tokenAdmin); // lo que había, para devolverlo al final
});

test.afterAll(async () => {
  try {
    if (original) await guardar(tokenAdmin, original);
  } finally {
    await prisma?.$disconnect();
  }
});

test("el admin carga y guarda: bancos, Galicia y Fija y UVA siguen al recargar", async ({ page }) => {
  await preparar();

  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Financiación");
  const guardarBoton = botonGuardar(tarjeta);
  await expect(grupoDeOpciones(tarjeta, "Tipos de cuota").getByRole("radio")).toHaveText([
    "Solo fija", "Solo UVA", "Fija y UVA", "Sin definir",
  ]);
  await expect(guardarBoton).toBeDisabled(); // sin cambios no se puede guardar

  await elegirOpcion(tarjeta, "¿Trabaja con bancos?", "Sí");
  await tarjeta.getByLabel("Agregar banco").fill("Galicia");
  await tarjeta.getByRole("button", { name: "Agregar banco" }).click();
  await expect(tarjeta.getByText("Galicia", { exact: true })).toBeVisible();
  await elegirOpcion(tarjeta, "Tipos de cuota", "Fija y UVA");

  await expect(guardarBoton).toBeEnabled();
  await guardarBoton.click();
  await expect(page.getByText("Condiciones actualizadas")).toBeVisible();

  await page.reload();
  const recargada = await abrirConfiguracion(page, tokenAdmin, "Financiación");
  await expect(opcionDe(recargada, "¿Trabaja con bancos?", "Sí")).toBeChecked();
  await expect(recargada.getByText("Galicia", { exact: true })).toBeVisible();
  await expect(opcionDe(recargada, "Tipos de cuota", "Fija y UVA")).toBeChecked();
});

test("las opciones se manejan con el teclado y Sin definir se guarda", async ({ page }) => {
  await preparar({ trabajaBancos: true, bancos: ["Galicia"], tiposCuota: "fija" });
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Financiación");

  await expect(opcionDe(tarjeta, "¿Trabaja con bancos?", "Sí")).toBeChecked(); // ya cargó
  await page.getByRole("heading", { name: "Financiación", level: 2 }).focus();
  await page.keyboard.press("Tab");
  await expect(opcionDe(tarjeta, "¿Trabaja con bancos?", "Sí")).toBeFocused();
  await flechaDerecha(page, opcionDe(tarjeta, "¿Trabaja con bancos?", "No"));
  await flechaDerecha(page, opcionDe(tarjeta, "¿Trabaja con bancos?", "Sin definir"));
  await expect(tarjeta.getByLabel("Agregar banco")).toHaveCount(0);

  await elegirOpcion(tarjeta, "Tipos de cuota", "Sin definir");
  await botonGuardar(tarjeta).click();
  await expect(page.getByText("Condiciones actualizadas")).toBeVisible();

  const guardado = await leer(tokenAdmin);
  expect(guardado.trabajaBancos).toBe(null);
  expect(guardado.tiposCuota).toBe(null);

  await page.reload();
  const recargada = await abrirConfiguracion(page, tokenAdmin, "Financiación");
  await expect(opcionDe(recargada, "¿Trabaja con bancos?", "Sin definir")).toBeChecked();
  await expect(opcionDe(recargada, "Tipos de cuota", "Sin definir")).toBeChecked();
});

test("la tarjeta tiene los dos Sí/No de financiación y, con Sí en financieras, la lista con Agregar financiera", async ({ page }) => {
  await preparar();
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Financiación");
  for (const etiqueta of ["¿Trabaja con bancos?", "¿Trabaja con financieras?"]) {
    await expect(grupoDeOpciones(tarjeta, etiqueta).getByRole("radio")).toHaveText(["Sí", "No", "Sin definir"]);
  }
  await expect(tarjeta.getByLabel("Agregar financiera")).toHaveCount(0);
  await elegirOpcion(tarjeta, "¿Trabaja con financieras?", "Sí");
  await expect(tarjeta.getByLabel("Agregar financiera")).toBeVisible();
  await expect(tarjeta.getByRole("button", { name: "Agregar financiera" })).toBeVisible();
});

test("la tarjeta no muestra ¿Financia por la casa?", async ({ page }) => {
  await preparar();
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Financiación");
  await expect(grupoDeOpciones(tarjeta, "¿Trabaja con bancos?")).toBeVisible();
  await expect(tarjeta.getByText("¿Financia por la casa?")).toHaveCount(0);
  await expect(tarjeta.getByLabel("¿Financia por la casa?")).toHaveCount(0);
});

test("medios de pago: la lista de tarjetas y la de cheques aparecen solo con Sí", async ({ page }) => {
  await preparar();
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Medios de pago");
  await expect(tarjeta.getByText("Medios de pago", { exact: true })).toBeVisible();

  const medios = [
    { pregunta: "¿Acepta tarjetas?", agregar: "Agregar tarjeta", ejemplo: "Visa" },
    { pregunta: "¿Acepta cheques?", agregar: "Agregar cheque", ejemplo: "Al día" },
  ];
  for (const { pregunta, agregar, ejemplo } of medios) {
    await expect(grupoDeOpciones(tarjeta, pregunta).getByRole("radio")).toHaveText(["Sí", "No", "Sin definir"]);
    for (const opcion of ["Sin definir", "No"]) {
      await elegirOpcion(tarjeta, pregunta, opcion);
      await expect(tarjeta.getByLabel(agregar)).toHaveCount(0);
      await expect(tarjeta.getByRole("button", { name: agregar })).toHaveCount(0);
      await expect(tarjeta.getByPlaceholder(ejemplo, { exact: true })).toHaveCount(0);
      await expect(tarjeta.getByRole("list").filter({ hasText: ejemplo })).toHaveCount(0);
    }
    await elegirOpcion(tarjeta, pregunta, "Sí");
    await expect(tarjeta.getByLabel(agregar)).toBeVisible();
    await expect(tarjeta.getByRole("button", { name: agregar })).toBeVisible();
    // El ejemplo se ve en el campo (placeholder) y no figura como nombre agregado.
    await expect(tarjeta.getByPlaceholder(ejemplo, { exact: true })).toBeVisible();
    await expect(tarjeta.getByLabel(agregar)).toHaveValue("");
    await expect(tarjeta.getByRole("listitem")).toHaveCount(0);
    await expect(tarjeta.getByText(ejemplo, { exact: true })).toHaveCount(0);
  }
});

test("medios de pago: tarjetas en Sí con Visa y cheques en No se guardan y siguen al recargar", async ({ page }) => {
  await preparar();
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Medios de pago");

  await elegirOpcion(tarjeta, "¿Acepta tarjetas?", "Sí");
  await tarjeta.getByLabel("Agregar tarjeta").fill("Visa");
  await tarjeta.getByRole("button", { name: "Agregar tarjeta" }).click();
  await expect(tarjeta.getByText("Visa", { exact: true })).toBeVisible();
  await elegirOpcion(tarjeta, "¿Acepta cheques?", "No");
  await botonGuardar(tarjeta).click();
  await expect(page.getByText("Condiciones actualizadas")).toBeVisible();

  const guardado = await leer(tokenAdmin);
  expect(guardado.aceptaTarjetas).toBe(true);
  expect(guardado.tarjetas).toEqual(["Visa"]);
  expect(guardado.aceptaCheques).toBe(false);
  expect(guardado.cheques).toEqual([]);
  expect("financiaCasa" in guardado).toBe(false);

  await page.reload();
  const recargada = await abrirConfiguracion(page, tokenAdmin, "Medios de pago");
  await expect(opcionDe(recargada, "¿Acepta tarjetas?", "Sí")).toBeChecked();
  await expect(recargada.getByText("Visa", { exact: true })).toBeVisible();
  await expect(opcionDe(recargada, "¿Acepta cheques?", "No")).toBeChecked();
  await expect(recargada.getByLabel("Agregar cheque")).toHaveCount(0);
});

test("medios de pago: efectivo, transferencia y dólares se guardan con Sí, No y Sin definir, sin lista", async ({ page }) => {
  await preparar();
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Medios de pago");

  const preguntas = ["¿Acepta efectivo?", "¿Acepta transferencia?", "¿Acepta dólares?"];
  for (const pregunta of preguntas) {
    await expect(grupoDeOpciones(tarjeta, pregunta).getByRole("radio")).toHaveText(["Sí", "No", "Sin definir"]);
    await expect(opcionDe(tarjeta, pregunta, "Sin definir")).toBeChecked();
    // Ni con Sí aparece una lista para agregar nombres.
    await elegirOpcion(tarjeta, pregunta, "Sí");
    await expect(tarjeta.getByRole("button", { name: /^Agregar (efectivo|transferencia|dólares)/ })).toHaveCount(0);
    await expect(tarjeta.getByLabel(/^Agregar (efectivo|transferencia|dólares)/)).toHaveCount(0);
  }

  await elegirOpcion(tarjeta, "¿Acepta efectivo?", "Sí");
  await elegirOpcion(tarjeta, "¿Acepta transferencia?", "No");
  await elegirOpcion(tarjeta, "¿Acepta dólares?", "Sin definir");
  await botonGuardar(tarjeta).click();
  await expect(page.getByText("Condiciones actualizadas")).toBeVisible();

  const guardado = await leer(tokenAdmin);
  expect(guardado.aceptaEfectivo).toBe(true);
  expect(guardado.aceptaTransferencia).toBe(false);
  expect(guardado.aceptaDolares).toBe(null);

  await page.reload();
  const recargada = await abrirConfiguracion(page, tokenAdmin, "Medios de pago");
  await expect(opcionDe(recargada, "¿Acepta efectivo?", "Sí")).toBeChecked();
  await expect(opcionDe(recargada, "¿Acepta transferencia?", "No")).toBeChecked();
  await expect(opcionDe(recargada, "¿Acepta dólares?", "Sin definir")).toBeChecked();
  await expect(recargada.getByRole("listitem")).toHaveCount(0);
});

test("un banco repetido o un nombre vacío muestran el error y no mandan ningún PUT", async ({ page }) => {
  await preparar({ trabajaBancos: true, bancos: ["Galicia"] });
  const puts = contarPut(page);
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Financiación");
  const agregar = tarjeta.getByRole("button", { name: "Agregar banco" });

  await tarjeta.getByLabel("Agregar banco").fill("galicia");
  await agregar.click();
  await expect(tarjeta.getByRole("alert")).toBeVisible();
  await expect(tarjeta.getByText("Galicia", { exact: true })).toHaveCount(1);

  await tarjeta.getByLabel("Agregar banco").fill("   ");
  await agregar.click();
  await expect(tarjeta.getByRole("alert")).toBeVisible();

  expect(puts).toEqual([]);
});

test("garantía: con Sí aparece el detalle, con No la respuesta del bot y con Sin definir ningún campo", async ({ page }) => {
  await preparar();
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Garantía y usados");
  const detalle = tarjeta.getByLabel("Detalle de la garantía");
  const respuesta = tarjeta.getByLabel("Qué responde el bot si preguntan por la garantía");
  const aclaracion = tarjeta.getByText("Vale para los usados: los 0 km llevan la garantía de fábrica.");

  await expect(aclaracion).toHaveCount(0);
  await elegirOpcion(tarjeta, "¿Da garantía propia?", "Sí");
  await expect(detalle).toBeVisible();
  await expect(respuesta).toHaveCount(0);
  await expect(aclaracion).toBeVisible();

  await elegirOpcion(tarjeta, "¿Da garantía propia?", "No");
  await expect(detalle).toHaveCount(0);
  await expect(respuesta).toBeVisible();
  await expect(tarjeta.getByText("Si lo dejás vacío, el bot dice que la garantía la explica el asesor.")).toBeVisible();

  await elegirOpcion(tarjeta, "¿Da garantía propia?", "Sin definir");
  await expect(detalle).toHaveCount(0);
  await expect(respuesta).toHaveCount(0);
  await expect(aclaracion).toHaveCount(0);

  await elegirOpcion(tarjeta, "¿Recibe usados como parte de pago?", "Sí");
  await expect(tarjeta.getByLabel("Detalle de los usados")).toBeVisible();
  await elegirOpcion(tarjeta, "¿Recibe usados como parte de pago?", "No");
  await expect(tarjeta.getByLabel("Detalle de los usados")).toHaveCount(0);
});

test("garantía en No: la respuesta del bot se guarda y sigue al recargar", async ({ page }) => {
  await preparar();
  const tarjeta = await abrirConfiguracion(page, tokenAdmin, "Garantía y usados");
  const texto = "Podés traer a tu mecánico de confianza para que revise el auto.";

  await elegirOpcion(tarjeta, "¿Da garantía propia?", "No");
  await tarjeta.getByLabel("Qué responde el bot si preguntan por la garantía").fill(texto);
  await botonGuardar(tarjeta).click();
  await expect(page.getByText("Condiciones actualizadas")).toBeVisible();
  expect((await leer(tokenAdmin)).garantiaDetalle).toBe(texto);

  await page.reload();
  const recargada = await abrirConfiguracion(page, tokenAdmin, "Garantía y usados");
  await expect(opcionDe(recargada, "¿Da garantía propia?", "No")).toBeChecked();
  await expect(recargada.getByLabel("Qué responde el bot si preguntan por la garantía")).toHaveValue(texto);
});

test("un asesor no ve la sección Configuración, así que no ve la tarjeta", async ({ page }) => {
  test.skip(!tokenAsesor, "No hay un usuario asesor activo en la base local (la prueba no crea usuarios)");

  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), tokenAsesor);
  await page.goto("/admin");
  await expect(page.locator("aside")).toBeVisible();
  await expect(page.locator("aside").getByText("Configuración", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Condiciones de venta" })).toHaveCount(0);
});
