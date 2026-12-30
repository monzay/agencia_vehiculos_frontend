import { test, expect } from "@playwright/test";
import { entrarAlPanel, irASeccion, esperarQueEntre, sobre, vehiculoSimulado, visible } from "./apoyo/modales-apoyo.mjs";

// Los cuatro datos técnicos del formulario de vehículos, con el backend simulado.
// Nada llega al backend ni a la base: lo que no se simula acá y escribe, se aborta.

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
};
const TAMANOS = [
  { nombre: "computadora", ancho: 1366, alto: 768 },
  { nombre: "celular", ancho: 375, alto: 700 },
];
const NULOS = { valvulas: null, airbags: null, aire: null, direccion: null };
const PROPUESTA = {
  valvulas: { valor: "16", enlaces: ["https://www.fichas-e2e.com/stepway", "javascript:alert(1)"] },
  airbags: { valor: null, enlaces: [] },
  aire: { valor: "si", enlaces: ["https://otra-e2e.com/aire"] },
  direccion: { valor: null, enlaces: ["https://uno-e2e.com/d", "https://dos-e2e.com/d"] },
};

const falla = (status, error) => ({ status, json: { ok: false, error } });
const exito = (data) => ({ status: 200, json: sobre(data) });
const guardado = (datos = {}, desactualizados = false) => exito({ datos: { ...NULOS, ...datos }, desactualizados });

function compuerta() {
  let abrir;
  const espera = new Promise((ok) => (abrir = ok));
  return { espera, abrir };
}

// Cada respuesta es `{ status, json }` o una función que la devuelve. Los pedidos quedan en `envios`.
async function preparar(page, respuestas = {}) {
  const contestar = {
    buscar: exito(PROPUESTA),
    leer: guardado(),
    guardar: guardado(),
    alta: exito(vehiculoSimulado("E2E9", [])),
    edicion: exito(vehiculoSimulado("E2E1", [])),
    ...respuestas,
  };
  const envios = [];
  await entrarAlPanel(page);
  await page.route(/\/api\/(datos-tecnicos|vehiculos(\/E2E\d)?$)/, async (ruta) => {
    const pedido = ruta.request();
    const metodo = pedido.method();
    const { pathname } = new URL(pedido.url());
    const clave = {
      "POST /api/datos-tecnicos/buscar": "buscar",
      "GET /api/datos-tecnicos": "leer",
      "PUT /api/datos-tecnicos": "guardar",
      "POST /api/vehiculos": "alta",
      "PATCH /api/vehiculos": "edicion",
    }[`${metodo} ${pathname.replace(/\/E2E\d$/, "")}`];
    if (metodo === "OPTIONS") return ruta.fulfill({ status: 204, headers: CORS });
    if (!clave) return ruta.fallback();
    envios.push({ clave, ruta: pathname, cuerpo: metodo === "GET" ? null : pedido.postDataJSON() });
    const respuesta = contestar[clave];
    const { status, json } = typeof respuesta === "function" ? await respuesta(pathname) : respuesta;
    // El pedido pudo haberse cancelado mientras esperaba.
    return ruta.fulfill({ status, json, headers: CORS }).catch(() => {});
  });
  await irASeccion(page, "Vehículos");
  return { envios, de: (clave) => envios.filter((e) => e.clave === clave) };
}

async function abrirAlta(page, { version = "Privilege 1.6N" } = {}) {
  await page.getByRole("button", { name: "Nuevo vehículo" }).click();
  await page.getByLabel("Marca / Nombre *").fill("Renault");
  await page.getByLabel("Modelo *").fill("Stepway");
  await page.getByLabel("Versión").fill(version);
  await page.getByLabel("Año *").fill("2018");
  await page.getByLabel("Precio (ARS) *").fill("12000000");
}

async function abrirEdicion(page) {
  await visible(page, 'button[title="Editar"]').click();
}

const casillero = (page, nombre) => page.getByLabel(nombre, { exact: true });
const nota = (page, campo) => page.getByTestId(`nota-${campo}`);
const botonBuscar = (page) => page.getByRole("button", { name: "Buscar datos técnicos" });
const modal = (page, titulo) => page.getByRole("heading", { name: titulo });
const AVISO_REVISAR = "Revisá estos datos: cambió el vehículo";

async function esperarCerrado(page) {
  await expect(page.getByRole("heading", { name: /vehículo$/ })).toHaveCount(0);
}

for (const { nombre, ancho, alto } of TAMANOS) {
  test.describe(nombre, () => {
    test.use({ viewport: { width: ancho, height: alto } });

    test("Busca y completa: los casilleros quedan con lo encontrado y sus enlaces, sin guardar nada", async ({ page }) => {
      const { envios, de } = await preparar(page);
      await abrirAlta(page);
      await botonBuscar(page).click();

      await expect(casillero(page, "Válvulas")).toHaveValue("16");
      await expect(casillero(page, "Aire acondicionado")).toHaveValue("si");
      await expect(nota(page, "valvulas")).toContainText("De internet, revisalo");
      const enlace = nota(page, "valvulas").getByRole("link");
      await expect(enlace).toHaveCount(1);
      await expect(enlace).toHaveText("fichas-e2e.com");
      await expect(enlace).toHaveAttribute("target", "_blank");
      await expect(enlace).toHaveAttribute("rel", "noopener noreferrer");
      await expect(page.getByText("Revisalos antes de guardar")).toBeVisible();
      expect(envios.map((e) => e.clave)).toEqual(["buscar"]);
      expect(de("buscar")[0].cuerpo).toEqual({ marca: "Renault", modelo: "Stepway", version: "Privilege 1.6N", anio: "2018" });
      await expect(modal(page, "Nuevo vehículo")).toBeVisible();
      await esperarQueEntre(expect, page, "datos técnicos");

      await casillero(page, "Válvulas").fill("8");
      await expect(nota(page, "valvulas")).toHaveCount(0);
      await expect(nota(page, "aire")).toContainText("De internet, revisalo");
    });

    test("Lo que ya estaba escrito: ese casillero queda como estaba y se completan los vacíos", async ({ page }) => {
      await preparar(page);
      await abrirAlta(page);
      await casillero(page, "Válvulas").fill("8");
      await botonBuscar(page).click();

      await expect(casillero(page, "Aire acondicionado")).toHaveValue("si");
      await expect(casillero(page, "Válvulas")).toHaveValue("8");
      await expect(nota(page, "valvulas")).toHaveCount(0);
    });

    test("Un dato que no aparece: queda vacío y dice No encontrado, o que las páginas no coinciden", async ({ page }) => {
      await preparar(page);
      await abrirAlta(page);
      await botonBuscar(page).click();

      await expect(nota(page, "airbags")).toHaveText("No encontrado");
      await expect(casillero(page, "Airbags")).toHaveValue("");
      await expect(nota(page, "direccion")).toContainText("Las páginas no coinciden");
      await expect(nota(page, "direccion").getByRole("link")).toHaveText(["uno-e2e.com", "dos-e2e.com"]);
      await expect(casillero(page, "Dirección")).toHaveValue("");
    });

    test("Falla o tarda demasiado: se avisa, lo escrito queda y el vehículo se guarda sin esos datos", async ({ page }) => {
      const mensaje = "La búsqueda tardó demasiado y se cortó.";
      const { de } = await preparar(page, { buscar: falla(504, mensaje) });
      await abrirAlta(page);
      await casillero(page, "Airbags").fill("2");
      await botonBuscar(page).click();

      await expect(page.getByRole("alert").filter({ hasText: mensaje })).toBeVisible();
      await expect(casillero(page, "Airbags")).toHaveValue("2");
      await expect(botonBuscar(page)).toBeEnabled();
      await page.getByRole("button", { name: "Crear vehículo" }).click();
      await esperarCerrado(page);
      expect(de("alta")).toHaveLength(1);
      expect(de("guardar").map((e) => e.cuerpo)).toEqual([{ valvulas: "", airbags: "2", aire: "", direccion: "" }]);
    });

    test("Cambia el vehículo mientras busca: lo encontrado no se completa", async ({ page }) => {
      const { espera, abrir } = compuerta();
      const { de } = await preparar(page, { buscar: () => espera.then(() => exito(PROPUESTA)) });
      await abrirAlta(page);
      await botonBuscar(page).click();
      await expect(page.getByRole("button", { name: "Buscando…" })).toBeDisabled();
      await page.getByLabel("Versión").fill("Intens 1.6N");
      await expect(botonBuscar(page)).toBeEnabled();
      abrir();

      await page.waitForTimeout(500);
      await expect(casillero(page, "Válvulas")).toHaveValue("");
      await expect(nota(page, "airbags")).toHaveCount(0);
      expect(de("buscar")).toHaveLength(1);
    });

    test("Cambia el vehículo después de buscar: se vacía lo del botón y lo escrito queda para revisar", async ({ page }) => {
      await preparar(page);
      await abrirAlta(page);
      await casillero(page, "Airbags").fill("2");
      await botonBuscar(page).click();
      await expect(casillero(page, "Válvulas")).toHaveValue("16");
      await expect(page.getByText(AVISO_REVISAR)).toHaveCount(0);
      await page.getByLabel("Versión").fill("Intens 1.6N");

      await expect(casillero(page, "Válvulas")).toHaveValue("");
      await expect(casillero(page, "Aire acondicionado")).toHaveValue("");
      await expect(casillero(page, "Airbags")).toHaveValue("2");
      await expect(nota(page, "direccion")).toHaveCount(0);
      await expect(page.getByText(AVISO_REVISAR)).toBeVisible();
    });

    test("cerrar el modal cancela la búsqueda en curso", async ({ page }) => {
      const { espera, abrir } = compuerta();
      const { de } = await preparar(page, { buscar: () => espera.then(() => exito(PROPUESTA)) });
      const cancelados = [];
      page.on("requestfailed", (pedido) => cancelados.push(new URL(pedido.url()).pathname));
      await abrirAlta(page);
      await botonBuscar(page).click();
      await expect.poll(() => de("buscar").length).toBe(1);
      await page.getByRole("button", { name: "Cancelar" }).click();

      await expect.poll(() => cancelados).toContain("/api/datos-tecnicos/buscar");
      abrir();
    });

    test("al editar se cargan los datos guardados y solo se mandan si cambiaron", async ({ page }) => {
      const { de } = await preparar(page, { leer: guardado({ valvulas: "8", airbags: "2" }) });
      await abrirEdicion(page);
      await expect(casillero(page, "Válvulas")).toHaveValue("8");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);
      expect(de("guardar")).toHaveLength(0);

      await abrirEdicion(page);
      await expect(casillero(page, "Válvulas")).toHaveValue("8");
      await casillero(page, "Válvulas").fill("16");
      await casillero(page, "Airbags").fill("");
      await casillero(page, "Dirección").selectOption("electrica");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);
      expect(de("guardar").map((e) => [e.ruta, e.cuerpo])).toEqual([
        ["/api/datos-tecnicos/E2E1", { valvulas: "16", airbags: "", aire: "", direccion: "electrica" }],
      ]);
      expect(de("edicion").length + de("guardar").length).toBe(3);
    });

    test("los datos desactualizados se muestran para revisar y se vuelven a guardar", async ({ page }) => {
      const { de } = await preparar(page, { leer: guardado({ valvulas: "16" }, true) });
      await abrirEdicion(page);
      await expect(casillero(page, "Válvulas")).toHaveValue("16");
      await expect(page.getByText(AVISO_REVISAR)).toBeVisible();
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);
      expect(de("guardar")).toHaveLength(1);
    });

    test("si no se pueden cargar los datos, se avisa y guardar el vehículo no los borra", async ({ page }) => {
      const { de } = await preparar(page, { leer: falla(500, "Error interno") });
      await abrirEdicion(page);
      await expect(page.getByRole("alert").filter({ hasText: "No se pudieron cargar los datos técnicos" })).toBeVisible();
      await expect(casillero(page, "Válvulas")).toBeDisabled();
      await expect(botonBuscar(page)).toBeDisabled();
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);
      expect(de("edicion")).toHaveLength(1);
      expect(de("guardar")).toHaveLength(0);
    });

    test("una respuesta sin datos se trata como que no se pudieron cargar", async ({ page }) => {
      await preparar(page, { leer: exito([]) });
      await abrirEdicion(page);
      await expect(page.getByRole("alert").filter({ hasText: "No se pudieron cargar los datos técnicos" })).toBeVisible();
      await expect(page.getByLabel("Modelo *")).toBeVisible();
    });

    test("mientras cargan los datos, guardar el vehículo no los pisa", async ({ page }) => {
      const { espera, abrir } = compuerta();
      const { de } = await preparar(page, { leer: () => espera.then(() => guardado({ valvulas: "8" })) });
      await abrirEdicion(page);
      await expect(casillero(page, "Válvulas")).toBeDisabled();
      await page.getByRole("button", { name: "Guardar cambios" }).click();

      await expect(page.getByRole("alert").filter({ hasText: "sus datos técnicos todavía se estaban cargando" })).toBeVisible();
      await expect(modal(page, "Editar vehículo")).toBeVisible();
      abrir();
      await expect(casillero(page, "Válvulas")).toHaveValue("8");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);
      expect(de("guardar")).toHaveLength(0);
    });

    test("cerrar mientras guarda no se puede y los datos van al vehículo que se guardó", async ({ page }) => {
      const { espera, abrir } = compuerta();
      const { de } = await preparar(page, {
        leer: guardado({ valvulas: "8" }),
        edicion: () => espera.then(() => exito(vehiculoSimulado("E2E1", []))),
      });
      await abrirEdicion(page);
      await casillero(page, "Válvulas").fill("16");
      await page.getByRole("button", { name: "Guardar cambios" }).click();

      await expect(page.getByRole("button", { name: "Cancelar" })).toBeDisabled();
      await page.getByRole("button", { name: "Cerrar", exact: true }).click();
      await page.getByRole("button", { name: "Nuevo vehículo" }).focus();
      await page.keyboard.press("Enter");
      await expect(modal(page, "Editar vehículo")).toBeVisible();
      await expect(casillero(page, "Válvulas")).toHaveValue("16");
      abrir();
      await esperarCerrado(page);
      expect(de("guardar").map((e) => [e.ruta, e.cuerpo.valvulas])).toEqual([["/api/datos-tecnicos/E2E1", "16"]]);
    });

    test("lo que la búsqueda trae después de tocar Guardar no se guarda", async ({ page }) => {
      const busqueda = compuerta();
      const alta = compuerta();
      const { de } = await preparar(page, {
        buscar: () => busqueda.espera.then(() => exito(PROPUESTA)),
        alta: () => alta.espera.then(() => exito(vehiculoSimulado("E2E9", []))),
      });
      await abrirAlta(page);
      await casillero(page, "Airbags").fill("2");
      await botonBuscar(page).click();
      await expect.poll(() => de("buscar").length).toBe(1);
      await page.getByRole("button", { name: "Crear vehículo" }).click();
      busqueda.abrir();
      await expect(casillero(page, "Válvulas")).toHaveValue("16");
      alta.abrir();
      await esperarCerrado(page);
      expect(de("guardar").map((e) => e.cuerpo)).toEqual([{ valvulas: "", airbags: "2", aire: "", direccion: "" }]);
    });

    test("abrir otro vehículo con el modal abierto carga sus datos y no le guarda los del anterior", async ({ page }) => {
      const leer = (ruta) => guardado(ruta.endsWith("E2E1") ? { valvulas: "8" } : { airbags: "4" });
      const { de } = await preparar(page, { leer });
      await abrirEdicion(page);
      await casillero(page, "Válvulas").fill("16");
      // El modal no retiene el foco: con el teclado se llega a la lista de atrás.
      await page.locator('button[title="Editar"]').locator("visible=true").nth(1).focus();
      await page.keyboard.press("Enter");

      await expect(casillero(page, "Airbags")).toHaveValue("4");
      await expect(casillero(page, "Válvulas")).toHaveValue("");
      await casillero(page, "Airbags").fill("6");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);
      expect(de("guardar").map((e) => [e.ruta, e.cuerpo])).toEqual([
        ["/api/datos-tecnicos/E2E2", { valvulas: "", airbags: "6", aire: "", direccion: "" }],
      ]);
    });

    test("una respuesta de la búsqueda sin datos se avisa como falla", async ({ page }) => {
      await preparar(page, { buscar: { status: 200, json: { ok: true } } });
      await abrirAlta(page);
      await botonBuscar(page).click();
      await expect(page.getByRole("alert").filter({ hasText: "No se pudo buscar en internet." })).toBeVisible();
      await expect(page.getByLabel("Modelo *")).toHaveValue("Stepway");
    });

    test("al terminar la búsqueda se anuncia, también si no encontró nada", async ({ page }) => {
      await preparar(page, { buscar: exito({}) });
      await abrirAlta(page);
      await expect(page.getByText("Búsqueda terminada")).toHaveCount(0);
      await botonBuscar(page).click();
      await expect(page.locator("[aria-live]").filter({ hasText: "Búsqueda terminada" })).toHaveCount(1);
    });

    test("con el aviso a la vista no se recarga el panel; se recarga al cerrar o al guardar bien", async ({ page }) => {
      let fallan = true;
      await preparar(page, { guardar: () => (fallan ? falla(500, "Error interno") : guardado({ valvulas: "16" })) });
      let recargas = 0;
      page.on("request", (r) => r.method() === "GET" && new URL(r.url()).pathname === "/api/vehiculos/admin/todos" && recargas++);
      const aviso = page.getByText(/El vehículo se guardó, pero sus datos técnicos no/);
      const conAviso = async () => {
        await abrirAlta(page);
        await casillero(page, "Válvulas").fill("16");
        recargas = 0;
        await page.getByRole("button", { name: "Crear vehículo" }).click();
        await expect(aviso).toBeVisible();
        await page.waitForTimeout(500);
        expect(recargas).toBe(0);
      };

      await conAviso();
      await page.getByRole("button", { name: "Cancelar" }).click();
      await esperarCerrado(page);
      await expect.poll(() => recargas).toBe(1);

      await conAviso();
      fallan = false;
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);
      await expect.poll(() => recargas).toBe(1);
    });

    test("Los datos no se pudieron guardar: el formulario sigue abierto y no crea otro vehículo", async ({ page }) => {
      let intentos = 0;
      const guardar = () => (++intentos === 1 ? falla(409, "Otra persona guardó estos datos.") : guardado({ valvulas: "16" }));
      const { de } = await preparar(page, { guardar });
      await abrirAlta(page);
      await casillero(page, "Válvulas").fill("16");
      await page.getByRole("button", { name: "Crear vehículo" }).click();

      await expect(page.getByText(/El vehículo se guardó, pero sus datos técnicos no/)).toBeVisible();
      await expect(modal(page, "Editar vehículo")).toBeVisible();
      await expect(casillero(page, "Válvulas")).toHaveValue("16");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await esperarCerrado(page);

      expect(de("alta")).toHaveLength(1);
      expect(de("edicion").map((e) => e.ruta)).toEqual(["/api/vehiculos/E2E9"]);
      expect(de("guardar").map((e) => e.ruta)).toEqual(["/api/datos-tecnicos/E2E9", "/api/datos-tecnicos/E2E9"]);
    });
  });
}
