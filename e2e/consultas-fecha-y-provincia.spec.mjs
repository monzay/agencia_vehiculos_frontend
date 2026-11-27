import { test, expect } from "@playwright/test";

// Fecha ("Hoy", "Ayer" o dd/mm/aaaa) y provincia en Consultas, contra el stack local. Crea sus propios
// clientes y consultas (número de Jujuy, código de área 388) y al terminar borra físicamente solo lo que creó.

const BACKEND = new URL("../../backend/", import.meta.url);
const SELLO = `E2E-FEC-${String(Date.now()).slice(-7)}`;
const TELEFONO_JUJUY = "5493886123456";
const ZONA = "America/Argentina/Buenos_Aires";

let prisma;
let tokenAdmin;
const creados = { clientes: [], sesiones: [] };
let horaHoy; // "hh:mm:ss" de la consulta de hoy, en Argentina

test.describe.configure({ mode: "serial" });

const nombreDe = (sufijo) => `${SELLO} ${sufijo}`;

// Fecha de calendario en Argentina, desplazada `dias` (0 = hoy, -1 = ayer): "aaaa-mm-dd".
function diaEnArgentina(dias) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date()); // aaaa-mm-dd
  const medio = new Date(`${hoy}T12:00:00Z`);
  medio.setUTCDate(medio.getUTCDate() + dias);
  return medio.toISOString().slice(0, 10);
}

// Argentina es UTC-3 todo el año.
const enArgentina = (dia, hora) => new Date(`${dia}T${hora}-03:00`);

// "Hoy" nunca en el futuro: ahora menos 5 minutos; si eso cae en el día anterior (Argentina), ahora menos 1 minuto.
function inicioDeHoy() {
  const ahora = Date.now();
  const diaAhora = diaEnArgentina(0);
  let inicio = new Date(ahora - 5 * 60_000);
  if (new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(inicio) !== diaAhora) inicio = new Date(ahora - 60_000);
  return inicio;
}

const horaEnArgentina = (fecha) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(fecha);

async function crearConsulta(sufijo, inicio) {
  const cliente = await prisma.clientes.create({
    data: { nombre: nombreDe(sufijo), canal: "web", telefono: TELEFONO_JUJUY },
  });
  creados.clientes.push(cliente.id);
  const sesion = await prisma.chat_estado.create({
    data: { cliente_id: cliente.id, clasificacion: "CALIENTE", score: 10, sesion_inicio: inicio },
  });
  creados.sesiones.push(sesion.id);
}

test.beforeAll(async () => {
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
  tokenAdmin = firmarToken(admin);
  const inicioHoy = inicioDeHoy();
  inicioHoy.setMilliseconds(0);
  horaHoy = horaEnArgentina(inicioHoy);
  await crearConsulta("de hoy", inicioHoy);
  await crearConsulta("de ayer", enArgentina(diaEnArgentina(-1), "23:50:00"));
  await crearConsulta("antigua", enArgentina("2026-11-20", "10:30:15"));
});

test.afterAll(async () => {
  if (!prisma) return;
  await prisma.chat_estado.deleteMany({ where: { id: { in: creados.sesiones } } });
  await prisma.clientes.deleteMany({ where: { id: { in: creados.clientes } } });
  await prisma.$disconnect();
});

async function abrirConsultas(page) {
  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), tokenAdmin);
  await page.goto("/admin");
  await page.locator("aside").getByText("Consultas", { exact: true }).click();
  await page.getByPlaceholder("Buscar…").fill(SELLO);
}

const fila = (page, sufijo) => page.locator("tr").filter({ hasText: nombreDe(sufijo) });
const tarjetaMovil = (page, sufijo) => page.locator('div[class~="md:hidden"] > div').filter({ hasText: nombreDe(sufijo) });

test("la lista muestra Hoy y Ayer con la hora abajo", async ({ page }) => {
  await abrirConsultas(page);

  const hoy = fila(page, "de hoy");
  await expect(hoy).toBeVisible();
  await expect(hoy.getByText("Hoy", { exact: true })).toBeVisible();
  await expect(hoy.getByText(horaHoy, { exact: true })).toBeVisible();

  const ayer = fila(page, "de ayer");
  await expect(ayer.getByText("Ayer", { exact: true })).toBeVisible();
  await expect(ayer.getByText("23:50:00", { exact: true })).toBeVisible();

  const antigua = fila(page, "antigua");
  await expect(antigua.getByText("20/11/2026", { exact: true })).toBeVisible();
  await expect(antigua.getByText("10:30:15", { exact: true })).toBeVisible();

  // La hora va debajo de la fecha, en la misma celda.
  const celda = hoy.locator("td").filter({ hasText: "Hoy" });
  const cajaFecha = await celda.getByText("Hoy", { exact: true }).boundingBox();
  const cajaHora = await celda.getByText(horaHoy, { exact: true }).boundingBox();
  expect(cajaHora.y).toBeGreaterThan(cajaFecha.y);

  // En el celular, Hoy y Ayer también, con la hora al lado.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(tarjetaMovil(page, "de hoy")).toContainText(new RegExp(`Hoy\\s*${horaHoy}`));
  await expect(tarjetaMovil(page, "de ayer")).toContainText(/Ayer\s*23:50:00/);
  await expect(tarjetaMovil(page, "antigua")).toContainText(/20\/11\/2026\s*10:30:15/);
});

test("la lista de consultas no muestra la provincia del número, en la computadora ni en el celular", async ({ page }) => {
  await abrirConsultas(page);

  await expect(fila(page, "de hoy")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Provincia" })).toHaveCount(0);
  await expect(page.locator("table")).not.toContainText("Jujuy");
  await expect(page.locator("table")).toContainText("388"); // el teléfono sigue

  await page.setViewportSize({ width: 390, height: 844 });
  const tarjeta = tarjetaMovil(page, "de hoy");
  await expect(tarjeta).toBeVisible();
  await expect(tarjeta).not.toContainText("Jujuy");
  await expect(tarjeta).toContainText("388");
});

test("el detalle de la consulta no muestra la provincia y dice Hoy", async ({ page }) => {
  await abrirConsultas(page);
  await fila(page, "de hoy").click();

  const detalle = page.getByRole("dialog");
  await expect(detalle).toBeVisible();
  await expect(detalle).toContainText(nombreDe("de hoy"));
  await expect(detalle).toContainText("388");
  await expect(detalle).toContainText(new RegExp(`Hoy\\b.*${horaHoy}`));
  await expect(detalle).not.toContainText("Jujuy");

  // El de ayer también: dice Ayer con su hora.
  await detalle.getByRole("button", { name: "Cerrar" }).click();
  await expect(detalle).toHaveCount(0);
  await fila(page, "de ayer").click();
  const detalleAyer = page.getByRole("dialog");
  await expect(detalleAyer).toContainText(nombreDe("de ayer"));
  await expect(detalleAyer).toContainText(/Ayer.*23:50:00/);
  await expect(detalleAyer).not.toContainText("Jujuy");
});
