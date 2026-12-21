import { test, expect } from "@playwright/test";
import { prepararConfiguracion, abrirConfiguracion } from "./apoyo/configuracion-simulada.mjs";

// Configuración: el índice, una parte a la vez y la barra de guardar. La API se simula con
// estado (ver apoyo/configuracion-simulada.mjs): no se lee ni se escribe la base.

const GRUPOS = [
  { grupo: "La agencia", partes: ["Ubicación", "Horarios de atención"] },
  { grupo: "Condiciones de venta", partes: ["Financiación", "Medios de pago", "Garantía y usados"] },
  { grupo: "Consultas", partes: ["Reparto entre asesores", "Chat web", "Crédito y privacidad"] },
  { grupo: "Cuenta", partes: ["Mis datos"] },
];
const PARTES = GRUPOS.flatMap((g) => g.partes);
const DIRECCION_NUEVA = "Calle Nueva 123, Jujuy";

const indice = (page) => page.getByRole("navigation", { name: "Secciones de Configuración" });
const itemDelIndice = (page, parte) => indice(page).getByRole("button", { name: new RegExp(`^${parte}`) });
const parteAbierta = (page, nombre) => page.getByRole("region", { name: nombre });
const titulo = (page, nombre) => page.getByRole("heading", { name: nombre, level: 2 });
const guardar = (region) => region.getByRole("button", { name: "Guardar", exact: true });
const descartar = (region) => region.getByRole("button", { name: "Descartar", exact: true });

async function entrar(page) {
  const simulada = await prepararConfiguracion(page);
  await abrirConfiguracion(page);
  await expect(indice(page)).toBeVisible();
  return simulada;
}

async function elegir(page, parte) {
  await itemDelIndice(page, parte).click();
  await expect(titulo(page, parte)).toBeVisible();
  return parteAbierta(page, parte);
}

test.describe("en la computadora", () => {
  test.use({ viewport: { width: 1440, height: 800 } });

  test("el índice muestra los cuatro grupos y las nueve partes", async ({ page }) => {
    await entrar(page);

    await expect(indice(page).getByRole("heading")).toHaveText(GRUPOS.map((g) => g.grupo));
    for (const { grupo, partes } of GRUPOS) {
      const botones = indice(page).getByRole("group", { name: grupo }).getByRole("button");
      await expect(botones).toHaveText(partes.map((p) => new RegExp(`^${p}`)));
    }
    await expect(indice(page).getByRole("button")).toHaveCount(PARTES.length);
  });

  test("si fallan las condiciones de venta, se avisa, no se puede guardar y Reintentar las carga", async ({ page }) => {
    const { datos } = await prepararConfiguracion(page);
    datos.condicionesFalla = true;
    await abrirConfiguracion(page);
    await expect(indice(page)).toBeVisible();

    for (const parte of ["Financiación", "Medios de pago", "Garantía y usados"]) {
      await expect(itemDelIndice(page, parte)).toContainText("No se pudo cargar");
    }
    const region = await elegir(page, "Financiación");
    await expect(region.getByRole("alert")).toContainText("Falla simulada de las condiciones.");
    await expect(guardar(region)).toBeDisabled();
    await expect(region.getByLabel("¿Trabaja con bancos?")).toHaveCount(0);

    // Falla otra vez: vuelve el error.
    await region.getByRole("button", { name: "Reintentar" }).click();
    await expect(region.getByRole("alert")).toContainText("Falla simulada de las condiciones.");

    // Ahora carga: el error desaparece y se ven los datos.
    datos.condicionesFalla = false;
    await region.getByRole("button", { name: "Reintentar" }).click();
    await expect(region.getByLabel("¿Trabaja con bancos?")).toBeVisible();
    await expect(region.getByRole("alert")).toHaveCount(0);
    await expect(itemDelIndice(page, "Financiación")).not.toContainText("No se pudo cargar");
  });

  test("Descartar vuelve a lo guardado sin mandar nada", async ({ page }) => {
    const { envios } = await entrar(page);
    const region = await elegir(page, "Ubicación");
    await expect(region.getByText("Todo guardado")).toBeVisible();
    await expect(guardar(region)).toBeDisabled();
    await expect(descartar(region)).toBeDisabled();

    const direccion = region.getByLabel("Dirección");
    const guardada = await direccion.inputValue();
    await direccion.fill(DIRECCION_NUEVA);
    await expect(region.getByText("Cambios sin guardar")).toBeVisible();
    await descartar(region).click();

    await expect(direccion).toHaveValue(guardada);
    await expect(region.getByText("Todo guardado")).toBeVisible();
    expect(envios).toEqual([]);
  });

  test("si falla al guardar, se ve el error y queda lo escrito", async ({ page }) => {
    const { datos } = await entrar(page);
    datos.fallaAlGuardar = ["ubicacion"];
    const region = await elegir(page, "Ubicación");

    await region.getByLabel("Dirección").fill(DIRECCION_NUEVA);
    await guardar(region).click();

    await expect(region.getByRole("alert")).toContainText("No se pudo guardar (simulado).");
    await expect(region.getByLabel("Dirección")).toHaveValue(DIRECCION_NUEVA);
    await expect(region.getByText("Cambios sin guardar")).toBeVisible();
    await expect(guardar(region)).toBeEnabled();
  });

  test("las partes de condiciones de venta se guardan juntas y la barra nombra la otra", async ({ page }) => {
    const { envios } = await entrar(page);

    const financiacion = await elegir(page, "Financiación");
    await financiacion.getByLabel("¿Trabaja con bancos?").selectOption({ label: "Sí" });
    await financiacion.getByLabel("Agregar banco").fill("Galicia");
    await financiacion.getByRole("button", { name: "Agregar banco" }).click();
    await expect(financiacion.getByText("Galicia", { exact: true })).toBeVisible();
    await expect(financiacion.getByText(/También hay cambios en/)).toHaveCount(0);

    const medios = await elegir(page, "Medios de pago");
    await expect(medios.getByText("Todo guardado")).toHaveCount(0);
    await expect(medios.getByText("También hay cambios en Financiación")).toBeVisible();
    await expect(guardar(medios)).toBeEnabled();
    await expect(medios.getByLabel("¿Trabaja con bancos?")).toHaveCount(0); // los campos de cada parte, en su parte

    await medios.getByLabel("¿Acepta efectivo?").selectOption({ label: "No" });
    await guardar(medios).click();
    await expect(medios.getByText("Todo guardado")).toBeVisible();

    expect(envios).toHaveLength(1);
    expect(envios[0]).toMatchObject({ metodo: "PUT", ruta: "/api/condiciones-venta" });
    expect(Object.keys(envios[0].cuerpo)).toHaveLength(16);
    expect(envios[0].cuerpo).toMatchObject({ trabajaBancos: true, bancos: ["Galicia"], aceptaEfectivo: false });
  });

  test("cambiar de parte conserva lo escrito y el índice lo marca", async ({ page }) => {
    await entrar(page);
    const ubicacion = await elegir(page, "Ubicación");
    await ubicacion.getByLabel("Dirección").fill(DIRECCION_NUEVA);

    await elegir(page, "Horarios de atención");
    await expect(itemDelIndice(page, "Ubicación")).toContainText("Cambios sin guardar");

    const volvio = await elegir(page, "Ubicación");
    await expect(volvio.getByLabel("Dirección")).toHaveValue(DIRECCION_NUEVA);
    await expect(itemDelIndice(page, "Horarios de atención")).not.toContainText("Cambios sin guardar");
  });

  test("la recarga del panel no pisa lo que está sin guardar", async ({ page }) => {
    const { datos } = await entrar(page);
    const ubicacion = await elegir(page, "Ubicación");
    await ubicacion.getByLabel("Dirección").fill(DIRECCION_NUEVA);

    await elegir(page, "Reparto entre asesores");
    // La recarga que dispara apagar un asesor trae otra dirección y otros horarios.
    datos.ubicacion = { ...datos.ubicacion, direccion: "Dirección de la recarga" };
    datos.horarios = datos.horarios.map((d) => (d.dia === 1 ? { ...d, cierre: "20:00", apertura_2: null, cierre_2: null } : d));
    const recarga = page.waitForResponse((r) => r.url().endsWith("/api/horarios") && r.request().method() === "GET");
    await page.getByRole("switch").nth(1).click();
    await recarga;

    const volvio = await elegir(page, "Ubicación");
    await expect(volvio.getByLabel("Dirección")).toHaveValue(DIRECCION_NUEVA);
    await expect(itemDelIndice(page, "Horarios de atención")).toContainText("Lun 9:00–20:00");
  });
});

test.describe("la página baja", () => {
  test.use({ viewport: { width: 1440, height: 420 } });

  test("en la computadora: una parte a la vez y el índice fijo al bajar", async ({ page }) => {
    await entrar(page);
    await expect(itemDelIndice(page, "Horarios de atención")).toHaveAttribute("aria-current", "true");
    await expect(titulo(page, "Horarios de atención")).toBeVisible();

    const region = await elegir(page, "Ubicación");
    await expect(region.getByLabel("Dirección")).toBeVisible();
    await expect(titulo(page, "Horarios de atención")).toHaveCount(0);
    await expect(itemDelIndice(page, "Ubicación")).toHaveAttribute("aria-current", "true");

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(itemDelIndice(page, "Ubicación")).toBeInViewport();
    await expect(guardar(region)).toBeInViewport(); // la barra también queda a la vista
  });
});

test.describe("en el teléfono", () => {
  test.use({ viewport: { width: 390, height: 780 } });

  test("en el teléfono: del índice a la parte y de vuelta, con el foco en su lugar", async ({ page }) => {
    await entrar(page);
    await expect(indice(page)).toBeVisible();
    await expect(titulo(page, "Horarios de atención")).toBeHidden();
    await expect(page.getByRole("button", { name: "Volver a Configuración" })).toBeHidden();

    const region = await elegir(page, "Financiación");
    await expect(indice(page)).toBeHidden();
    await expect(titulo(page, "Financiación")).toBeFocused();
    await expect(region.getByLabel("¿Trabaja con bancos?")).toBeVisible();

    await page.getByRole("button", { name: "Volver a Configuración" }).click();
    await expect(indice(page)).toBeVisible();
    await expect(region).toBeHidden();
    await expect(itemDelIndice(page, "Financiación")).toBeFocused();
  });
});

test("ninguna parte desborda a lo ancho en 320, 390, 1024 y 1440", async ({ page }) => {
  await prepararConfiguracion(page);
  const hayDesborde = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

  for (const ancho of [320, 390, 1024, 1440]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    await abrirConfiguracion(page);
    await expect(indice(page)).toBeVisible();
    for (const parte of PARTES) {
      await elegir(page, parte);
      expect(await hayDesborde(), `${parte} a ${ancho} px`).toBe(false);
      const volver = page.getByRole("button", { name: "Volver a Configuración" });
      if (await volver.isVisible()) await volver.click();
    }
  }
});
