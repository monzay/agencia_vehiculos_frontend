import { test, expect } from "@playwright/test";
import {
  TAMANOS, entrarAlPanel, irASeccion, visible, esperarQueEntre, desplazarHastaElFinal, sobre,
} from "./apoyo/modales-apoyo.mjs";
import { CASOS, API_DE_LOS_CASOS } from "./apoyo/modales-casos.mjs";

// Modales del panel en pantallas bajas: a todo control se llega desplazando y el título,
// la X y los botones de acción quedan a la vista. Sin tocar datos: la API del backend se
// simula (los GET) o se aborta (todo lo demás). No se lee la base.

const abrirNuevoVehiculo = async (page) => {
  await irASeccion(page, "Vehículos");
  await page.getByRole("button", { name: "Nuevo vehículo" }).click();
};
const abrirEdicion = async (page) => {
  await irASeccion(page, "Vehículos");
  await visible(page, '[title="Editar"]').click();
};
const abrirDetalle = async (page) => {
  await irASeccion(page, "Vehículos");
  await visible(page, '[title="Ver detalle del vehículo"]').click();
};

for (const { ancho, alto } of TAMANOS) {
  test.describe(`${ancho}x${alto}`, () => {
    test.use({ viewport: { width: ancho, height: alto } });
    test.beforeEach(async ({ page }) => entrarAlPanel(page));

    test("crear un vehículo: se llega a todos los controles", async ({ page }) => {
      await abrirNuevoVehiculo(page);
      await esperarQueEntre(expect, page, "Nuevo vehículo");
    });

    test("editar un vehículo con seis fotos: se llega a todos los controles", async ({ page }) => {
      await abrirEdicion(page);
      await expect(page.getByRole("button", { name: "Guardar cambios" })).toBeAttached();
      await expect(page.getByRole("button", { name: "Quitar", exact: true })).toHaveCount(6); // la principal y las cinco de la galería
      await esperarQueEntre(expect, page, "Editar vehículo con seis fotos");
    });

    test("los demás modales: se llega a todos los controles", async ({ page }) => {
      test.setTimeout(300_000);
      page.setDefaultTimeout(8000); // un modal que no abre no tiene que trabar a los demás
      await entrarAlPanel(page, API_DE_LOS_CASOS);
      const fallas = [];
      for (const caso of CASOS.filter((c) => !c.soloAngosto || ancho < 768)) {
        try {
          await test.step(caso.nombre, async () => {
            await caso.abrir(page);
            await esperarQueEntre(expect, page, caso.nombre);
            await caso.verificar?.(page, expect);
          });
        } catch (error) {
          fallas.push(`${caso.nombre}: ${error.message.split("\n").slice(0, 12).join(" | ")}`);
        }
      }
      expect(fallas, `Modales que fallan en ${ancho}x${alto}`).toEqual([]);
    });

    test("el aviso de error se ve al guardar", async ({ page }) => {
      await abrirNuevoVehiculo(page);
      await page.getByRole("button", { name: "Crear vehículo" }).click();
      await expect(page.getByText("Marca, modelo, año y precio son obligatorios.")).toBeInViewport({ ratio: 0.9 });
    });

    test("el título y los botones quedan a la vista al desplazar", async ({ page }) => {
      const modal = page.locator("body > .fixed.inset-0").last();
      const equis = modal.getByRole("button", { name: "Cerrar", exact: true }).first();
      const aLaVista = async (elementos, donde) => {
        for (const [nombre, e] of Object.entries(elementos)) {
          await expect(e, `${donde}: ${nombre}`).toBeInViewport({ ratio: 0.9 });
        }
      };

      await abrirEdicion(page);
      await modal.getByRole("button", { name: "Guardar cambios" }).waitFor();
      expect(await desplazarHastaElFinal(page), "formulario: cuánto bajó el cuerpo").toBeGreaterThan(0);
      await aLaVista({
        título: modal.getByRole("heading", { name: "Editar vehículo" }),
        X: equis,
        Cancelar: modal.getByRole("button", { name: "Cancelar" }),
        "Guardar cambios": modal.getByRole("button", { name: "Guardar cambios" }),
      }, "formulario");
      await modal.getByRole("button", { name: "Cancelar" }).click();

      await abrirDetalle(page);
      await modal.getByRole("heading", { name: /Marca E2E/ }).waitFor();
      expect(await desplazarHastaElFinal(page), "detalle: cuánto bajó el cuerpo").toBeGreaterThan(0);
      await aLaVista({
        título: modal.getByRole("heading", { name: /Marca E2E/ }),
        X: equis,
        Cerrar: modal.getByRole("button", { name: "Cerrar", exact: true }).last(),
      }, "detalle");
    });
  });
}

test.describe("envío del formulario de vehículo", () => {
  test.use({ viewport: { width: 740, height: 360 } });

  test("el formulario se envía con Enter y con el botón", async ({ page }) => {
    await entrarAlPanel(page);
    const envios = [];
    await page.route("**/api/vehiculos**", (ruta) => {
      const pedido = ruta.request();
      if (!["POST", "PATCH"].includes(pedido.method())) return ruta.fallback();
      envios.push(`${pedido.method()} ${new URL(pedido.url()).pathname}`);
      return ruta.fulfill({ json: sobre({ ref: "E2E9" }), headers: { "access-control-allow-origin": "*" } });
    });
    await irASeccion(page, "Vehículos");

    const enviarNuevo = async (mandar) => {
      await page.getByRole("button", { name: "Nuevo vehículo" }).click();
      await page.getByLabel("Marca / Nombre *").fill("Marca E2E");
      await page.getByLabel("Modelo *").fill("Prueba");
      await page.getByLabel("Año *").fill("2020");
      await page.getByLabel("Precio (ARS) *").fill("12000000");
      await mandar();
      await expect(page.getByRole("heading", { name: "Nuevo vehículo" })).toHaveCount(0);
    };
    await enviarNuevo(() => page.getByLabel("Modelo *").press("Enter"));
    await enviarNuevo(() => page.getByRole("button", { name: "Crear vehículo" }).click());

    const enviarEdicion = async (mandar) => {
      await visible(page, '[title="Editar"]').click();
      await mandar();
      await expect(page.getByRole("heading", { name: "Editar vehículo" })).toHaveCount(0);
    };
    await enviarEdicion(() => page.getByLabel("Modelo *").press("Enter"));
    await enviarEdicion(() => page.getByRole("button", { name: "Guardar cambios" }).click());

    expect(envios).toEqual(["POST /api/vehiculos", "POST /api/vehiculos", "PATCH /api/vehiculos/E2E1", "PATCH /api/vehiculos/E2E1"]);
  });
});
