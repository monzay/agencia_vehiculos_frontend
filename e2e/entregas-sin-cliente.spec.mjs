import { test, expect } from "@playwright/test";

// Entregas con o sin cliente. Corre contra el stack local (lecturas reales de sesión y
// configuración) pero todo lo que escribe está simulado: el Blob es compartido con producción
// y la base no se toca. Cualquier otro POST/PUT/PATCH/DELETE hace fallar la prueba.

const BACKEND = new URL("../../backend/", import.meta.url);
const ORIGENES = ["http://localhost:4000", "http://localhost:3000"];
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
};
const CLIENTE = { id: 7, nombre: "Cliente E2E Prueba", telefono: "3885550000" };
const IMAGENES = ["/images/showroom.png", "/images/showroom-camioneta.png"];
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

let tokenAdmin;
let estado;

const json = (route, status, cuerpo) =>
  route.fulfill({ status, headers: CORS, contentType: "application/json", body: JSON.stringify(cuerpo) });

const entregaSimulada = (n, cliente = null) => ({
  id: 100 + n,
  url: `/images/showroom.png?n=${n}`,
  created_at: new Date(2026, 11, 20 - n).toISOString(),
  cliente,
});

// Simula lo que escribe y bloquea cualquier otra escritura. Los GET que no se simulan pasan al stack local.
async function simular(page, { gestion = [], subidaFalla = false } = {}) {
  estado = { entregasCreadas: [], subidas: 0, escrituraInesperada: [] };
  await page.route(
    (url) => ORIGENES.includes(url.origin),
    async (route) => {
      const pedido = route.request();
      const url = new URL(pedido.url());
      const { pathname } = url;
      const metodo = pedido.method();

      const simulada =
        pathname === "/api/blob/upload" ||
        pathname === "/api/entregas" ||
        pathname === "/api/entregas/gestion" ||
        pathname === "/api/entregas/clientes" ||
        /^\/api\/novedades\/[^/]+\/visto$/.test(pathname);

      if (simulada && metodo === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });

      if (pathname === "/api/blob/upload" && metodo === "POST") {
        estado.subidas += 1;
        if (subidaFalla) return json(route, 500, { ok: false, error: "Falla simulada de la subida" });
        return json(route, 200, { ok: true, url: IMAGENES[(estado.subidas - 1) % IMAGENES.length] });
      }
      if (pathname === "/api/entregas" && metodo === "POST") {
        const cuerpo = pedido.postDataJSON();
        estado.entregasCreadas.push(cuerpo);
        const cliente = cuerpo.clienteId === CLIENTE.id ? CLIENTE : null;
        return json(route, 201, { ok: true, data: { id: 900 + estado.entregasCreadas.length, url: cuerpo.url, created_at: new Date().toISOString(), cliente } });
      }
      if (pathname === "/api/entregas/gestion" && metodo === "GET") return json(route, 200, { ok: true, data: gestion });
      if (pathname === "/api/entregas" && metodo === "GET") return json(route, 200, { ok: true, data: gestion });
      if (pathname === "/api/entregas/clientes" && metodo === "GET") return json(route, 200, { ok: true, data: [CLIENTE] });
      if (/^\/api\/novedades\/[^/]+\/visto$/.test(pathname) && metodo === "POST") return json(route, 200, { ok: true, data: {} });

      // El servidor de desarrollo de Next consulta esta ruta (sin escribir nada) cuando la página loguea un error.
      const lecturaDelDevServer = pathname === "/__nextjs_original-stack-frames";
      if (["GET", "HEAD", "OPTIONS"].includes(metodo) || lecturaDelDevServer) return route.fallback();
      estado.escrituraInesperada.push(`${metodo} ${url.origin}${pathname}`);
      return route.abort();
    },
  );
}

test.beforeAll(async () => {
  process.loadEnvFile(new URL(".env", BACKEND));
  if (new URL(process.env.DATABASE_URL).hostname !== "localhost") {
    throw new Error("Esta prueba solo corre contra la base local");
  }
  const { prisma } = await import(new URL("src/lib/prisma.js", BACKEND).href);
  const { firmarToken } = await import(new URL("src/lib/auth.js", BACKEND).href);
  const admin = await prisma.usuarios.findFirst({
    where: { rol: "admin", activo: true, deleted_at: null },
    select: { id: true, rol: true, nombre: true },
  });
  tokenAdmin = firmarToken(admin);
  await prisma.$disconnect();
});

test.afterEach(() => {
  expect(estado.escrituraInesperada, "escrituras no simuladas").toEqual([]);
});

async function abrirEntregas(page) {
  await page.addInitScript((valor) => localStorage.setItem("agencia_token", valor), tokenAdmin);
  await page.goto("/admin");
  await page.locator("aside").getByText("Entregas", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Subir fotos" })).toBeVisible();
}

const elegirFotos = (page, cantidad) =>
  page.locator('input[type="file"]').setInputFiles(
    Array.from({ length: cantidad }, (_, i) => ({ name: `foto-${i + 1}.png`, mimeType: "image/png", buffer: PNG })),
  );

test("sube una foto sin elegir cliente", async ({ page }) => {
  await simular(page);
  await abrirEntregas(page);

  await expect(page.getByRole("button", { name: "Subir fotos" })).toBeEnabled();
  await expect(page.getByText("Elegí el cliente para poder subir")).toHaveCount(0);
  await elegirFotos(page, 1);

  await expect(page.getByText("Sin cliente", { exact: true })).toBeVisible();
  await expect(page.getByText("1 foto cargada", { exact: true })).toBeVisible();
  expect(estado.subidas).toBe(1);
  expect(estado.entregasCreadas).toEqual([{ url: IMAGENES[0], clienteId: null }]);
});

test("sube dos fotos con cliente y después lo vacía", async ({ page }) => {
  await simular(page);
  await abrirEntregas(page);

  await expect(page.getByText("Cliente que recibió el auto (opcional)")).toBeVisible();
  await page.getByPlaceholder("Buscá por nombre o teléfono").fill("Cliente");
  await page.getByRole("button", { name: new RegExp(CLIENTE.nombre) }).click();
  await expect(page.getByRole("button", { name: "Quitar cliente" })).toBeVisible();

  await elegirFotos(page, 2);

  await expect(page.locator("figcaption", { hasText: CLIENTE.nombre })).toHaveCount(2);
  await expect(page.getByText("Sin cliente", { exact: true })).toHaveCount(0);
  expect(estado.entregasCreadas).toEqual([
    { url: IMAGENES[0], clienteId: CLIENTE.id },
    { url: IMAGENES[1], clienteId: CLIENTE.id },
  ]);
  await expect(page.getByRole("button", { name: "Quitar cliente" })).toHaveCount(0);
  await expect(page.getByPlaceholder("Buscá por nombre o teléfono")).toHaveValue("");
});

test("si la subida falla, el cliente sigue elegido", async ({ page }) => {
  await simular(page, { subidaFalla: true });
  await abrirEntregas(page);

  await page.getByPlaceholder("Buscá por nombre o teléfono").fill("Cliente");
  await page.getByRole("button", { name: new RegExp(CLIENTE.nombre) }).click();
  await elegirFotos(page, 1);

  await expect(page.getByText("Falla simulada de la subida")).toBeVisible();
  await expect(page.getByText(CLIENTE.nombre)).toBeVisible();
  await expect(page.getByRole("button", { name: "Quitar cliente" })).toBeEnabled();
  expect(estado.entregasCreadas).toEqual([]);
});

const ochoEntregas = () => Array.from({ length: 8 }, (_, i) => entregaSimulada(i + 1, i % 2 ? CLIENTE : null));

test("aclara que la portada muestra las seis más nuevas", async ({ page }) => {
  await simular(page, { gestion: ochoEntregas() });
  await abrirEntregas(page);

  await expect(page.getByText("8 fotos cargadas", { exact: true })).toBeVisible();
  await expect(page.getByText("La portada muestra las 6 más nuevas", { exact: true })).toBeVisible();
  await expect(page.getByText("en la galería del home")).toHaveCount(0);
});

test("la portada muestra las seis más nuevas", async ({ page }) => {
  await simular(page, { gestion: ochoEntregas() });
  await page.goto("/");

  const fotos = page.locator("#entregas figure img");
  await expect(fotos).toHaveCount(6);
  const origenes = await fotos.evaluateAll((imgs) => imgs.map((img) => new URL(img.src).searchParams.get("n")));
  expect(origenes).toEqual(["1", "2", "3", "4", "5", "6"]);
});
