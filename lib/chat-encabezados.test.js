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
