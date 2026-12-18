import { test, expect } from "@playwright/test";
import { entrarAlPanel, irASeccion, visible, sobre } from "./apoyo/modales-apoyo.mjs";
import { API_ASESORES } from "./apoyo/datos-simulados.mjs";

// El modal de asesor pide solo nombre, correo y contraseña. Sin tocar datos: la API se simula
// y el POST / PATCH se captura sin llegar al backend.

const CORS = { "access-control-allow-origin": "*" };
const ASESOR = API_ASESORES["/api/asesores"].data[0];
const API_EDICION = { "/api/asesores": sobre([{ ...ASESOR, telegramId: "@simulado" }]) };

// Se registra después de entrarAlPanel para que gane sobre la simulación que aborta lo que no es lectura.
async function capturarEnvios(page) {
  const envios = [];
  await page.route("**/api/asesores**", (ruta) => {
    const pedido = ruta.request();
    if (!["POST", "PATCH"].includes(pedido.method())) return ruta.fallback();
    envios.push({ metodo: pedido.method(), ruta: new URL(pedido.url()).pathname, cuerpo: pedido.postDataJSON() });
    return ruta.fulfill({ json: sobre({ ...ASESOR }), headers: CORS });
  });
  return envios;
}

test.describe("modal de asesor", () => {
  test.use({ viewport: { width: 1366, height: 800 } });

  test("crear un asesor pide y envía solo nombre, correo y contraseña", async ({ page }) => {
    await entrarAlPanel(page);
    const envios = await capturarEnvios(page);
    await irASeccion(page, "Asesores");
    await page.getByRole("button", { name: "Nuevo asesor" }).click();

    const formulario = page.locator("form", { has: page.getByRole("button", { name: "Crear asesor" }) });
    const inputs = formulario.locator("input:visible");
    await expect(inputs).toHaveCount(3);
    await formulario.getByLabel(/^Nombre/).fill("Asesor Nuevo");
    await formulario.getByLabel(/^Email/).fill("nuevo@e2e.test");
    await formulario.getByLabel(/^Contraseña/).fill("secreto123");
    await formulario.getByRole("button", { name: "Crear asesor" }).click();
    await expect(page.getByRole("heading", { name: "Nuevo asesor" })).toHaveCount(0);

    expect(envios).toHaveLength(1);
    expect(envios[0].metodo).toBe("POST");
    expect(Object.keys(envios[0].cuerpo).sort()).toEqual(["email", "nombre", "password"]);
  });

  test("editar un asesor no envía teléfono ni Telegram", async ({ page }) => {
    await entrarAlPanel(page, API_EDICION);
    const envios = await capturarEnvios(page);
    await irASeccion(page, "Asesores");
    await visible(page, '[title="Editar"]').click();

    const formulario = page.locator("form", { has: page.getByRole("button", { name: "Guardar cambios" }) });
    await formulario.getByLabel(/^Email/).fill("cambiado@e2e.test");
    await formulario.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByRole("heading", { name: "Editar asesor" })).toHaveCount(0);

    expect(envios).toHaveLength(1);
    expect(envios[0].metodo).toBe("PATCH");
    expect(envios[0].ruta).toBe(`/api/asesores/${ASESOR.id}`);
    expect(envios[0].cuerpo).not.toHaveProperty("telefono");
    expect(envios[0].cuerpo).not.toHaveProperty("telegramId");
    expect(envios[0].cuerpo.email).toBe("cambiado@e2e.test");
  });
});
