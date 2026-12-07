import { test } from "node:test";
import assert from "node:assert/strict";
import nextConfig from "../next.config.mjs";

const REGLAS_DEL_CHAT = ["/chat", "/chat/:path*"];
const GLOBAL = "/(.*)";

const valorDe = (regla, clave) => regla.headers.find((h) => h.key.toLowerCase() === clave.toLowerCase())?.value;

/** Directivas de una CSP: { "script-src": ["'self'", ...], ... } */
function directivas(csp) {
  return Object.fromEntries(
    csp
      .split(";")
      .map((parte) => parte.trim().split(/\s+/))
      .filter(([nombre]) => nombre)
      .map(([nombre, ...fuentes]) => [nombre, fuentes])
  );
}

test("Encabezados de /chat", async () => {
  const reglas = await nextConfig.headers();
  const posicionGlobal = reglas.findIndex((r) => r.source === GLOBAL);
  assert.ok(posicionGlobal >= 0, "sigue la regla global del sitio");

  for (const source of REGLAS_DEL_CHAT) {
    const posicion = reglas.findIndex((r) => r.source === source);
    assert.ok(posicion >= 0, `falta la regla para ${source}`);
    assert.ok(posicion > posicionGlobal, `${source} va DESPUÉS de la global: en Next gana la última regla`);

    const regla = reglas[posicion];
    assert.equal(valorDe(regla, "X-Robots-Tag"), "noindex");
    assert.equal(valorDe(regla, "Referrer-Policy"), "no-referrer");
    assert.equal(valorDe(regla, "Permissions-Policy"), "camera=(), microphone=(self), geolocation=()");
    assert.equal(valorDe(regla, "X-Frame-Options"), "DENY");

    const csp = valorDe(regla, "Content-Security-Policy");
    assert.ok(csp, `${source} trae su propia Content-Security-Policy`);
    const d = directivas(csp);

    assert.deepEqual(d["default-src"], ["'self'"]);
    assert.deepEqual(d["script-src"], ["'self'", "'unsafe-inline'"], "ni scripts de terceros ni la analítica");
    assert.deepEqual(d["style-src"], ["'self'", "'unsafe-inline'"]);
    assert.ok(d["img-src"].includes("'self'") && d["img-src"].includes("data:") && d["img-src"].includes("blob:"));
    assert.ok(d["img-src"].includes("https://*.public.blob.vercel-storage.com"), "fotos del Blob público");
    assert.ok(!d["img-src"].includes("https:"), "img-src no abre todo https:");
    assert.deepEqual(d["font-src"], ["'self'", "data:"]);
    assert.ok(d["connect-src"].includes("'self'"));
    assert.ok(!d["connect-src"].includes("https:"), "connect-src no abre todo https:");
    assert.deepEqual(d["media-src"], ["'self'", "blob:"]);
    assert.deepEqual(d["frame-ancestors"], ["'none'"]);
    assert.deepEqual(d["object-src"], ["'none'"]);
    assert.deepEqual(d["base-uri"], ["'none'"]);
    assert.deepEqual(d["form-action"], ["'self'"]);
    assert.equal(d["frame-src"], undefined, "el chat no embebe nada");

    assert.ok(!csp.includes("va.vercel-scripts.com"), "sin la analítica de Vercel");
    const dominiosDeScript = d["script-src"].filter((fuente) => /^(https?:)?\/\/|^https?:|\./.test(fuente));
    assert.deepEqual(dominiosDeScript, [], "ningún dominio de scripts");
  }
});

test("el resto del sitio queda igual: la regla global sigue con su CSP estricta", async () => {
  const reglas = await nextConfig.headers();
  const global = reglas.find((r) => r.source === GLOBAL);

  const csp = valorDe(global, "Content-Security-Policy");
  assert.ok(csp.includes("https://va.vercel-scripts.com"));
  assert.equal(valorDe(global, "X-Frame-Options"), "SAMEORIGIN");
  assert.equal(valorDe(global, "Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
  assert.equal(reglas.filter((r) => !REGLAS_DEL_CHAT.includes(r.source) && r.source !== GLOBAL).length, 0, "no hay otras reglas nuevas");
});

/** Importa `next.config.mjs` con el entorno dado (lee el entorno al importarse) y lo restaura al final. */
async function reglasConEntorno(caso, entorno) {
  const claves = Object.keys(entorno);
  const antes = Object.fromEntries(claves.map((clave) => [clave, process.env[clave]]));
  try {
    for (const clave of claves) {
      if (entorno[clave] === undefined) delete process.env[clave];
      else process.env[clave] = entorno[clave];
    }
    const modulo = await import(`../next.config.mjs?caso=${caso}`);
    const reglas = await modulo.default.headers();
    return directivas(valorDe(reglas.find((r) => r.source === "/chat/:path*"), "Content-Security-Policy"));
  } finally {
    for (const clave of claves) {
      if (antes[clave] === undefined) delete process.env[clave];
      else process.env[clave] = antes[clave];
    }
  }
}

test("el origen del backend está en connect-src de /chat", async () => {
  const d = await reglasConEntorno("produccion", { NODE_ENV: "production", NEXT_PUBLIC_API_URL: "https://api.ejemplo.com/api" });

  assert.ok(d["connect-src"].includes("https://api.ejemplo.com"), "connect-src trae el origen de NEXT_PUBLIC_API_URL");
  assert.ok(!d["connect-src"].includes("http://localhost:4000"), "en producción no queda el backend local");
  assert.ok(!d["img-src"].includes("http://localhost:4000"));
});

test("en desarrollo img-src y connect-src incluyen el backend local", async () => {
  const d = await reglasConEntorno("desarrollo", { NODE_ENV: "development", NEXT_PUBLIC_API_URL: undefined });

  assert.ok(d["img-src"].includes("http://localhost:4000"));
  assert.ok(d["connect-src"].includes("http://localhost:4000"));
});

test("el origen del backend también va en img-src si es distinto del local", async () => {
  const d = await reglasConEntorno("img", { NODE_ENV: "development", NEXT_PUBLIC_API_URL: "https://api.ejemplo.com" });

  assert.ok(d["connect-src"].includes("https://api.ejemplo.com"));
  assert.ok(d["img-src"].includes("https://api.ejemplo.com"), "las fotos del Blob simulado salen del backend");
});
