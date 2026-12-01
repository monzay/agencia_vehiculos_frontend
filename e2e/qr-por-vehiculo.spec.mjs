import { test, expect } from "@playwright/test";

// QR por vehículo: la ficha pública en el navegador, con la API simulada.
// Nada de esto toca el backend ni la base: cada pedido se responde con page.route.

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

function json(route, status, cuerpo) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: CORS,
    body: JSON.stringify(cuerpo),
  });
}

// Auto completo en el formato de mapAutoToVehiculo.
function autoFicha(extra = {}) {
  return {
    id: 13, ref: "13", brand: "Toyota", model: "Hilux", year: 2020, kms: 45000,
    condicion: "usado", tipo: "camioneta", combustible: "diesel", color: "Blanco",
    precio: 35000000, precio_final: 35000000, ahorro: 0, descuento: null, promociones: [],
    image: "/placeholder.svg", imagenes: ["/placeholder.svg"], disponible: true, stock: 1,
    ...extra,
  };
}

// Dos autos parecidos, en formato catálogo, con nombres que no se confunden con el pedido.
const PARECIDOS = [
  autoFicha({ id: 2, ref: "2", brand: "Honda", model: "Fit", year: 2019, precio: 9500000, precio_final: 9500000, tipo: "auto" }),
  autoFicha({ id: 3, ref: "3", brand: "Fiat", model: "Argo", year: 2021, precio: 11000000, precio_final: 11000000, tipo: "auto" }),
];

const TITULO_PARECIDOS = "También te pueden interesar";

// Registra los pedidos a una ruta y devuelve la lista (en el orden en que llegan).
function simularVista(page, cuerpos) {
  return page.route("**/api/vehiculos/13/vista", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    let cuerpo = null;
    try { cuerpo = req.postDataJSON(); } catch { cuerpo = null; }
    cuerpos.push(cuerpo);
    return route.fulfill({ status: 204, headers: CORS });
  });
}

function simularFicha(page, respuesta) {
  return page.route("**/api/vehiculos/13", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return respuesta(route);
  });
}

function simularSituacion(page, respuesta, contador) {
  return page.route("**/api/vehiculos/13/situacion", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (contador) contador.n += 1;
    return respuesta(route);
  });
}

// Todo lo que hay en la página antes del título de los parecidos (o todo, si no está).
async function textoDelAviso(page) {
  const texto = await page.locator("body").innerText();
  // El título se dibuja en mayúsculas por CSS: se busca sin distinguirlas.
  const i = texto.toLowerCase().indexOf(TITULO_PARECIDOS.toLowerCase());
  return i === -1 ? texto : texto.slice(0, i);
}

test.beforeEach(async ({ page }) => {
  // Por defecto la ficha no existe y la lista del catálogo viene vacía; cada test pisa lo que necesita.
  await page.route("**/api/vehiculos", (route) => json(route, 200, { ok: true, data: [] }));
});

test("entrar por el link del QR anota una visita qr y limpia la barra", async ({ page }) => {
  const visitas = [];
  await simularVista(page, visitas);
  await simularFicha(page, (route) => json(route, 200, { ok: true, data: autoFicha() }));

  await page.goto("/v/13");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hilux");
  await expect.poll(() => visitas.length).toBe(1);
  // Margen para que no llegue una segunda visita.
  await page.waitForTimeout(1500);
  expect(visitas).toHaveLength(1);
  expect(visitas[0]).toEqual({ origen: "qr" });

  await expect.poll(() => page.url()).toMatch(/\/catalogo\/13$/);
  expect(page.url()).not.toContain("origen");
});

test("abrir la ficha sin origen anota una visita común", async ({ page }) => {
  const visitas = [];
  await simularVista(page, visitas);
  await simularFicha(page, (route) => json(route, 200, { ok: true, data: autoFicha() }));

  await page.goto("/catalogo/13");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hilux");
  await expect.poll(() => visitas.length).toBe(1);
  await page.waitForTimeout(1500);
  expect(visitas).toHaveLength(1);
  expect(visitas[0]?.origen).not.toBe("qr");
});

// Ficha 404 + situación con el estado pedido.
async function abrirConSituacion(page, data) {
  await simularVista(page, []);
  await simularFicha(page, (route) => json(route, 404, { ok: false, error: "Vehiculo no encontrado" }));
  await simularSituacion(page, (route) => json(route, 200, { ok: true, data }));
  await page.goto("/catalogo/13");
}

async function verParecidos(page) {
  await expect(page.getByText(TITULO_PARECIDOS)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver Honda Fit", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver Fiat Argo", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Ver (Honda Fit|Fiat Argo)$/ })).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Ver todo el catálogo" }).first()).toBeVisible();
}

for (const [nombre, estado, titulo] of [
  ["un auto señado muestra el aviso y los parecidos", "senado", "Este auto está señado"],
  ["un auto en trámite muestra el aviso y los parecidos", "en_tramite", "Este auto está en trámite"],
]) {
  test(nombre, async ({ page }) => {
    await abrirConSituacion(page, {
      estado, marca: "Toyota", modelo: "Hilux", anio: 2020, imagen: "/placeholder.svg", parecidos: PARECIDOS,
      // Como si el backend lo filtrara por error: la pantalla no debe mostrarlo.
      precio: 43219000,
    });

    await expect(page.getByText(titulo)).toBeVisible();
    await expect(page.getByText("Toyota", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Hilux", { exact: false }).first()).toBeVisible();
    await verParecidos(page);

    // El aviso (todo lo que va antes de los parecidos) no lleva precio.
    const aviso = await textoDelAviso(page);
    expect(aviso).toContain(titulo);
    expect(aviso).not.toContain("$");
    for (const forma of ["43219000", "43.219.000", "43,219,000"]) {
      expect(aviso).not.toContain(forma);
    }
  });
}

test("un auto vendido muestra el aviso sin datos del auto", async ({ page }) => {
  await abrirConSituacion(page, { estado: "vendido", parecidos: PARECIDOS });

  await expect(page.getByText("Este auto ya se vendió")).toBeVisible();
  await verParecidos(page);

  const aviso = await textoDelAviso(page);
  expect(aviso).not.toContain("Toyota");
  expect(aviso).not.toContain("Hilux");
  expect(aviso).not.toContain("$");
});

test("un auto sin publicar dice vehículo no encontrado", async ({ page }) => {
  await abrirConSituacion(page, { estado: "no_disponible", parecidos: PARECIDOS });

  await expect(page.getByText("Vehículo no encontrado")).toBeVisible();
  await verParecidos(page);
});

test("sin parecidos queda solo el botón al catálogo", async ({ page }) => {
  await abrirConSituacion(page, {
    estado: "senado", marca: "Toyota", modelo: "Hilux", anio: 2020, imagen: "/placeholder.svg", parecidos: [],
  });

  await expect(page.getByText("Este auto está señado")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver todo el catálogo" }).first()).toBeVisible();
  await expect(page.getByText(TITULO_PARECIDOS)).toHaveCount(0);
});

test("un error del servidor no dice que el auto no existe", async ({ page }) => {
  const situacion = { n: 0 };
  await simularVista(page, []);
  await simularFicha(page, (route) => json(route, 500, { ok: false, error: "Error interno" }));
  await simularSituacion(page, (route) => json(route, 200, { ok: true, data: { estado: "vendido", parecidos: [] } }), situacion);

  await page.goto("/catalogo/13");

  await expect(page.getByText("No pudimos cargar el vehículo")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
  await expect(page.getByText("Vehículo no encontrado")).toHaveCount(0);
  expect(situacion.n).toBe(0);
});

test("una ref inexistente sigue diciendo vehículo no encontrado", async ({ page }) => {
  await simularVista(page, []);
  await simularFicha(page, (route) => json(route, 404, { ok: false, error: "Vehiculo no encontrado" }));
  await simularSituacion(page, (route) => json(route, 404, { ok: false, error: "Vehiculo no encontrado" }));

  await page.goto("/catalogo/13");

  await expect(page.getByText("Vehículo no encontrado")).toBeVisible();
  await expect(page.getByRole("link", { name: /catálogo/i }).last()).toBeVisible();
  await expect(page.getByText(TITULO_PARECIDOS)).toHaveCount(0);
});

test("si la situación dice disponible, vuelve a pedir la ficha una vez", async ({ page }) => {
  let fichas = 0;
  await simularVista(page, []);
  await simularFicha(page, (route) => {
    fichas += 1;
    return fichas === 1
      ? json(route, 404, { ok: false, error: "Vehiculo no encontrado" })
      : json(route, 200, { ok: true, data: autoFicha() });
  });
  await simularSituacion(page, (route) => json(route, 200, { ok: true, data: { estado: "disponible" } }));

  await page.goto("/catalogo/13");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hilux");
  await page.waitForTimeout(1000);
  expect(fichas).toBe(2);
});
