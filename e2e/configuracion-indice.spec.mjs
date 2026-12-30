import { test, expect } from "@playwright/test";
import { prepararConfiguracion, abrirConfiguracion, elegirOpcion, opcionDe, ASESOR } from "./apoyo/configuracion-simulada.mjs";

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

// El nombre más largo que admite la API (80), sin espacios: es el peor caso para el ancho.
const NOMBRE_LARGO = "Cooperativa".repeat(8).slice(0, 80);
const LISTAS_ABIERTAS = {
  trabajaBancos: true, bancos: ["Galicia", "Macro", "Santander", NOMBRE_LARGO],
  trabajaFinancieras: true, financieras: ["Credicuotas", "Decreditos", NOMBRE_LARGO],
  tiposCuota: "fija_y_uva",
  garantia: true, garantiaDetalle: "3 meses de motor y caja",
  recibeUsados: true, usadosDetalle: "autos y camionetas; motos no",
  aceptaTarjetas: true, tarjetas: ["Visa", "Mastercard", "Naranja", NOMBRE_LARGO],
  aceptaCheques: true, cheques: ["Al día", "Diferidos", NOMBRE_LARGO],
};

// Lo que tiene que estar a la vista en cada parte antes de medir el ancho.
const A_LA_VISTA = {
  "Financiación": (region) => [region.getByText(NOMBRE_LARGO).first(), region.getByText(NOMBRE_LARGO).nth(1)],
  "Medios de pago": (region) => [region.getByText(NOMBRE_LARGO).first(), region.getByText(NOMBRE_LARGO).nth(1)],
  "Garantía y usados": (region) => [region.getByLabel("Detalle de la garantía"), region.getByLabel("Detalle de los usados")],
};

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
    await expect(region.getByRole("radiogroup", { name: "¿Trabaja con bancos?" })).toHaveCount(0);

    // Reintentar pide de nuevo: la API responde otra vez y vuelve el error.
    const pedidos = [];
    page.on("request", (r) => r.method() === "GET" && r.url().endsWith("/api/condiciones-venta") && pedidos.push(r.url()));
    const otraRespuesta = page.waitForResponse((r) => r.url().endsWith("/api/condiciones-venta") && r.request().method() === "GET");
    await region.getByRole("button", { name: "Reintentar" }).click();
    expect((await otraRespuesta).status()).toBe(500);
    expect(pedidos).toHaveLength(1);
    await expect(region.getByRole("alert")).toContainText("Falla simulada de las condiciones.");

    // Mientras la respuesta tarda, el índice dice que está cargando y no se puede guardar.
    let soltar;
    datos.condicionesFalla = false;
    datos.condicionesEspera = new Promise((resolver) => (soltar = resolver));
    await region.getByRole("button", { name: "Reintentar" }).click();
    await expect(itemDelIndice(page, "Financiación")).toContainText("Cargando…");
    await expect(region.getByRole("alert")).toHaveCount(0);
    await expect(guardar(region)).toBeDisabled();
    for (const opcion of ["Sí", "No", "Sin definir"]) {
      await expect(opcionDe(region, "¿Trabaja con bancos?", opcion)).toBeDisabled();
    }

    // Ahora carga: se ven los datos.
    soltar();
    await expect(region.getByRole("radiogroup", { name: "¿Trabaja con bancos?" })).toBeVisible();
    await expect(itemDelIndice(page, "Financiación")).not.toContainText("Cargando");
    await expect(itemDelIndice(page, "Financiación")).not.toContainText("No se pudo cargar");
  });

  test("hasta que cargan los datos no se puede editar: con la API lenta no pisa los horarios", async ({ page }) => {
    const { datos, envios } = await prepararConfiguracion(page);
    let soltar;
    datos.horariosEspera = new Promise((resolver) => (soltar = resolver));
    await abrirConfiguracion(page);

    await expect(page.getByRole("status", { name: "Cargando" })).toBeVisible();
    await expect(indice(page)).toHaveCount(0);
    await expect(page.getByRole("switch")).toHaveCount(0);

    soltar();
    const region = await elegir(page, "Horarios de atención");
    await region.getByRole("switch", { name: "Sábado abierto" }).click();
    await guardar(region).click();
    await expect(region.getByText("Todo guardado")).toBeVisible();
    expect(envios).toHaveLength(1);
    expect(envios[0].cuerpo.dias.find((d) => d.dia === 1)).toMatchObject({ abierto: true, apertura: "09:00", cierre: "13:00" });
  });

  test("Mis datos: si el servidor guarda el email en minúsculas, queda guardado", async ({ page }) => {
    await entrar(page);
    const region = await elegir(page, "Mis datos");
    const email = region.getByLabel("Email (usuario para ingresar)");
    await email.fill("Joel@Agencia.com");
    await guardar(region).click();

    await expect(email).toHaveValue("joel@agencia.com");
    await expect(region.getByText("Todo guardado")).toBeVisible();
    await expect(guardar(region)).toBeDisabled();
  });

  test("un banco escrito sin agregar sigue ahí al volver a Financiación", async ({ page }) => {
    const { datos } = await prepararConfiguracion(page);
    datos.condiciones = { ...datos.condiciones, trabajaBancos: true, bancos: ["Galicia"] };
    await abrirConfiguracion(page);
    const region = await elegir(page, "Financiación");
    await region.getByLabel("Agregar banco").fill("Macro");
    await expect(region.getByText("Todo guardado")).toBeVisible(); // escribir sin agregar no es un cambio

    await elegir(page, "Ubicación");
    const volvio = await elegir(page, "Financiación");
    await expect(volvio.getByLabel("Agregar banco")).toHaveValue("Macro");

    await elegirOpcion(volvio, "¿Trabaja con financieras?", "No");
    await descartar(volvio).click();
    await expect(volvio.getByLabel("Agregar banco")).toHaveValue("");
  });

  test("el error de otra parte dice de cuál es", async ({ page }) => {
    const { datos } = await prepararConfiguracion(page);
    datos.condiciones = { ...datos.condiciones, trabajaBancos: true, bancos: ["Galicia"] };
    await abrirConfiguracion(page);
    const financiacion = await elegir(page, "Financiación");
    await financiacion.getByRole("button", { name: "Agregar banco" }).click();
    await expect(financiacion.getByRole("alert")).toHaveText("Escribí un nombre.");

    const medios = await elegir(page, "Medios de pago");
    await expect(medios.getByRole("alert")).toHaveText("Financiación: Escribí un nombre.");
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
    await elegirOpcion(financiacion, "¿Trabaja con bancos?", "Sí");
    await financiacion.getByLabel("Agregar banco").fill("Galicia");
    await financiacion.getByRole("button", { name: "Agregar banco" }).click();
    await expect(financiacion.getByText("Galicia", { exact: true })).toBeVisible();
    await expect(financiacion.getByText(/También hay cambios en/)).toHaveCount(0);

    const medios = await elegir(page, "Medios de pago");
    await expect(medios.getByText("Todo guardado")).toHaveCount(0);
    await expect(medios.getByText("También hay cambios en Financiación")).toBeVisible();
    await expect(guardar(medios)).toBeEnabled();
    await expect(medios.getByRole("radiogroup", { name: "¿Trabaja con bancos?" })).toHaveCount(0); // los campos de cada parte, en su parte

    await elegirOpcion(medios, "¿Acepta efectivo?", "No");
    await guardar(medios).click();
    await expect(medios.getByText("Todo guardado")).toBeVisible();

    expect(envios).toHaveLength(1);
    expect(envios[0]).toMatchObject({ metodo: "PUT", ruta: "/api/condiciones-venta" });
    expect(Object.keys(envios[0].cuerpo)).toHaveLength(16);
    expect(envios[0].cuerpo).toMatchObject({ trabajaBancos: true, bancos: ["Galicia"], aceptaEfectivo: false });
  });

  test("copiar el lunes deja cambios sin guardar y no manda nada", async ({ page }) => {
    const { envios } = await entrar(page);
    const region = await elegir(page, "Horarios de atención");
    await region.getByRole("button", { name: "Sacar el corte Lunes" }).click();
    await region.getByLabel("Cierre Lunes", { exact: true }).fill("20:00");
    await region.getByRole("button", { name: "Copiar el lunes a martes–viernes" }).click();

    await expect(region.getByText("Cambios sin guardar")).toBeVisible();
    for (const dia of ["Martes", "Miércoles", "Jueves", "Viernes"]) {
      await expect(region.getByLabel(`Cierre ${dia}`, { exact: true })).toHaveValue("20:00");
      await expect(region.getByRole("button", { name: `Agregar corte ${dia}` })).toBeVisible();
    }
    await expect(region.getByLabel("Cierre Sábado", { exact: true })).toHaveValue("13:00");
    expect(envios).toEqual([]);

    await guardar(region).click();
    await expect(region.getByText("Todo guardado")).toBeVisible();
    expect(envios).toHaveLength(1);
    expect(envios[0].cuerpo.dias.find((d) => d.dia === 3)).toMatchObject({ abierto: true, cierre: "20:00", apertura_2: null, cierre_2: null });
  });

  test("agregar y sacar el corte parten y juntan el día", async ({ page }) => {
    await entrar(page);
    const region = await elegir(page, "Horarios de atención");
    const agregar = region.getByRole("button", { name: "Agregar corte Sábado" });
    const sacar = region.getByRole("button", { name: "Sacar el corte Sábado" });
    await expect(region.getByRole("switch", { name: "Sábado abierto" })).toBeChecked();

    await agregar.click();
    await expect(sacar).toBeFocused();
    await expect(region.getByLabel("Cierre Sábado", { exact: true })).toHaveValue("13:00");
    await expect(region.getByLabel("Apertura tarde Sábado")).toHaveValue("16:00");

    await sacar.click();
    await expect(agregar).toBeFocused();
    await expect(region.getByLabel("Apertura tarde Sábado")).toHaveCount(0);
    await expect(region.getByText(/cortado/i)).toHaveCount(0);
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
    await expect(region.getByRole("radiogroup", { name: "¿Trabaja con bancos?" })).toBeVisible();

    await page.getByRole("button", { name: "Volver a Configuración" }).click();
    await expect(indice(page)).toBeVisible();
    await expect(region).toBeHidden();
    await expect(itemDelIndice(page, "Financiación")).toBeFocused();
  });

  test("en el teléfono: el campo para agregar ocupa el ancho y las opciones miden 40 px o más", async ({ page }) => {
    const { datos } = await prepararConfiguracion(page);
    datos.condiciones = { ...datos.condiciones, trabajaBancos: true, bancos: ["Galicia"] };
    await abrirConfiguracion(page);
    const region = await elegir(page, "Financiación");
    const campo = region.getByLabel("Agregar banco");
    await expect(campo).toBeVisible();

    const cajaRegion = await region.boundingBox();
    const cajaCampo = await campo.boundingBox();
    const cajaBoton = await region.getByRole("button", { name: "Agregar banco" }).boundingBox();
    expect(cajaCampo.width, "ancho del campo contra el de la parte").toBeGreaterThanOrEqual(cajaRegion.width * 0.9);
    expect(cajaCampo.width, "el campo no se sale de la parte").toBeLessThanOrEqual(cajaRegion.width);
    expect(cajaBoton.y, "el botón va debajo del campo").toBeGreaterThanOrEqual(cajaCampo.y + cajaCampo.height);

    const opciones = region.getByRole("radio");
    await expect(opciones).toHaveCount(10); // bancos 3, financieras 3, tipos de cuota 4
    for (const opcion of await opciones.all()) {
      const { height } = await opcion.boundingBox();
      expect(height, `alto de "${await opcion.textContent()}"`).toBeGreaterThanOrEqual(40);
    }
  });
});

for (const { width, height } of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`la barra queda al pie de la ventana aunque la parte sea corta (${width}x${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await entrar(page);
    const region = await elegir(page, "Mis datos");
    const barra = region.locator(":scope > :last-child"); // la barra es lo último de la parte
    await expect(guardar(barra)).toBeVisible();

    // Con poll porque el panel entra con una animación que la corre un instante.
    await expect
      .poll(async () => {
        const caja = await barra.boundingBox();
        return Math.abs(caja.y + caja.height - height);
      }, { message: "px entre el borde de abajo de la barra y el de la ventana" })
      .toBeLessThanOrEqual(1);
    // Y no queda nada para bajar: los márgenes negativos no agregan desplazamiento.
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
  });
}

test("en la computadora: el índice va del encabezado al pie de la ventana", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { datos } = await prepararConfiguracion(page);
  // Con muchos asesores, Reparto queda más alto que la ventana.
  datos.asesores = Array.from({ length: 20 }, (_, i) => ({ ...ASESOR, id: 100 + i, nombre: `Asesor ${i + 1}` }));
  await abrirConfiguracion(page);

  // Cuánto se aparta el índice del encabezado (64 px) y del pie de la ventana (900 px).
  const desvio = async () => {
    const caja = await indice(page).boundingBox();
    return Math.max(Math.abs(caja.y - 64), Math.abs(caja.y + caja.height - 900));
  };
  await elegir(page, "Reparto entre asesores");
  await expect.poll(desvio, { message: "px de desvío del índice" }).toBeLessThanOrEqual(1);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect.poll(desvio, { message: "px de desvío del índice, ya abajo" }).toBeLessThanOrEqual(1);
});

test("a 1024 px, el campo para agregar una financiera se lee entero", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  const { datos } = await prepararConfiguracion(page);
  datos.condiciones = { ...datos.condiciones, trabajaFinancieras: true, financieras: ["Financiera Norte"] };
  await abrirConfiguracion(page);
  const region = await elegir(page, "Financiación");
  await expect(region.getByText("Financiera Norte", { exact: true })).toBeVisible();

  await expect
    .poll(async () => (await region.getByLabel("Agregar financiera").boundingBox()).width, { message: "ancho del campo en px" })
    .toBeGreaterThanOrEqual(180);
});

test("a 320 px, Descartar y Guardar quedan en el mismo renglón", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await entrar(page);
  const region = await elegir(page, "Ubicación");
  await region.getByLabel("Dirección").fill(DIRECCION_NUEVA);
  await expect(region.getByText("Cambios sin guardar")).toBeVisible();

  const cajaDescartar = await descartar(region).boundingBox();
  const cajaGuardar = await guardar(region).boundingBox();
  expect(Math.abs(cajaDescartar.y - cajaGuardar.y), "px de diferencia de altura entre los dos botones").toBeLessThanOrEqual(1);
});

test("en Reparto, el interruptor de cada asesor dice de quién es", async ({ page }) => {
  await entrar(page);
  const region = await elegir(page, "Reparto entre asesores");
  await expect(region.getByRole("switch", { name: "Asesor Simulado recibe consultas" })).toBeChecked();
});

test("ninguna parte desborda a lo ancho en 320, 390, 1024 y 1440", async ({ page }) => {
  const { datos } = await prepararConfiguracion(page);
  datos.condiciones = { ...datos.condiciones, ...LISTAS_ABIERTAS };
  const hayDesborde = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

  for (const ancho of [320, 390, 1024, 1440]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    await abrirConfiguracion(page);
    await expect(indice(page)).toBeVisible();
    for (const parte of PARTES) {
      const region = await elegir(page, parte);
      for (const elemento of A_LA_VISTA[parte]?.(region) ?? []) await expect(elemento).toBeVisible();
      expect(await hayDesborde(), `${parte} a ${ancho} px`).toBe(false);
      // El panel recorta lo que sobra a lo ancho (overflow-x-clip), así que la página no alcanza: se mide su <main>.
      const sobra = await region.evaluate((r) => r.closest("main").scrollWidth - r.closest("main").clientWidth);
      expect(sobra, `px que se salen de ${parte} a ${ancho} px`).toBeLessThanOrEqual(0);
      const volver = page.getByRole("button", { name: "Volver a Configuración" });
      if (await volver.isVisible()) await volver.click();
    }
  }
});
