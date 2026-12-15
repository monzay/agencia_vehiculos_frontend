import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const ruta = (relativa) => new URL(`../../${relativa}`, import.meta.url);
const fuente = (relativa) => readFileSync(ruta(relativa), "utf8");
const normalizado = (relativa) => fuente(relativa).replace(/\s+/g, " ");

const TEXTO_FINANCIACION = "Te ofrecemos las mejores financiaciones, con cuotas que te queden cómodas.";
const TEXTO_PASO_CINCO = "Apenas te aprueban la financiación, en 1 o 2 días ya te lo podés estar llevando.";

test("el encabezado usa la foto del salón de Ortega con su texto alternativo", () => {
  const heroe = fuente("components/inicio/seccion-heroe.jsx");
  assert.match(heroe, /\/images\/showroom-ortega\.webp/);
  assert.match(heroe, /Salón de Ortega Automotores con vehículos en exhibición/);
  assert.doesNotMatch(heroe, /showroom\.png/);
});

test("la foto del salón de Ortega existe en public/images", () => {
  assert.ok(existsSync(ruta("public/images/showroom-ortega.webp")));
});

test("el encabezado usa una sola imagen", () => {
  assert.equal((fuente("components/inicio/seccion-heroe.jsx").match(/<Image\b/g) || []).length, 1);
});

test("el texto del encabezado ya no se empuja al pie y conserva las dos puntas", () => {
  const heroe = fuente("components/inicio/seccion-heroe.jsx");
  const bloque = heroe.match(/className="(relative z-10 [^"]*)"/);
  assert.ok(bloque, "falta el bloque de texto del encabezado");
  assert.doesNotMatch(bloque[1], /\bmt-auto\b/);
  assert.doesNotMatch(bloque[1], /\blg:items-end\b/);
  assert.match(bloque[1], /\blg:justify-between\b/);
});

test("Servicios tiene exactamente cuatro títulos, en orden", () => {
  const servicios = fuente("components/inicio/seccion-servicios.jsx");
  const titulos = [...servicios.matchAll(/titulo:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(titulos, [
    "Vehículos inspeccionados",
    "Financiación inmediata",
    "Atención personalizada",
    "Aceptamos usados",
  ]);
});

test("Servicios no promete garantía, entrega en todo el país ni una cantidad de cosas", () => {
  const servicios = fuente("components/inicio/seccion-servicios.jsx");
  assert.doesNotMatch(servicios, /garant[ií]a/i);
  assert.doesNotMatch(servicios, /todo el pa[ií]s/i);
  assert.doesNotMatch(servicios, /Seis cosas/);
});

test("Servicios dice el texto exacto de financiación", () => {
  assert.ok(normalizado("components/inicio/seccion-servicios.jsx").includes(TEXTO_FINANCIACION));
});

test("Servicios se ve en dos columnas como máximo", () => {
  const servicios = fuente("components/inicio/seccion-servicios.jsx");
  assert.match(servicios, /grid-cols-1[^"]*sm:grid-cols-2/);
  assert.doesNotMatch(servicios, /lg:grid-cols-3/);
});

test("Quiénes somos tiene el título nuevo y no nombra la garantía", () => {
  const nosotros = fuente("components/inicio/seccion-nosotros.jsx");
  assert.match(nosotros, /Una familia jujeña\s*<br \/>\s*que te acompaña\./);
  assert.doesNotMatch(nosotros, /garant[ií]a/i);
});

test("Quiénes somos dice los tres párrafos nuevos", () => {
  const nosotros = normalizado("components/inicio/seccion-nosotros.jsx");
  for (const parrafo of [
    "En Ortega Automotores te atiende una familia de Jujuy. Tenemos showroom en San Salvador, con autos, camionetas y motos, 0 km y usados.",
    "Revisamos cada vehículo antes de publicarlo. Si necesitás financiar, buscamos con vos una cuota que te quede cómoda; y si tenés un usado, lo tomamos como parte de pago.",
    "Queremos que compres con tranquilidad: antes de firmar sabés cómo está el vehículo, cuánto sale y cómo lo pagás.",
  ]) {
    assert.ok(nosotros.includes(parrafo), parrafo);
  }
});

test("el paso cinco de Cómo comprar dice el texto exacto", () => {
  assert.ok(normalizado("components/inicio/seccion-como-comprar.jsx").includes(TEXTO_PASO_CINCO));
});

test("Cómo comprar no ofrece 'Empezar por WhatsApp' y la portada sigue con el botón flotante", () => {
  assert.doesNotMatch(fuente("components/inicio/seccion-como-comprar.jsx"), /Empezar por WhatsApp/);
  assert.match(fuente("app/page.jsx"), /<BotonWhatsApp\b/);
});

test("ya no existen el selector de asesor de la portada ni la foto vieja", () => {
  assert.equal(existsSync(ruta("components/inicio/selector-asesor.jsx")), false);
  assert.equal(existsSync(ruta("public/images/showroom.png")), false);
});

test("el botón de WhatsApp tiene dos ondas decorativas que no tapan el clic", () => {
  const boton = fuente("components/inicio/boton-whatsapp.jsx");
  const ondas = boton.match(/<span\b[^>]*onda-whatsapp[^>]*\/>/g) || [];
  assert.equal(ondas.length, 2);
  for (const onda of ondas) {
    assert.match(onda, /aria-hidden="true"/);
    assert.match(onda, /pointer-events-none/);
  }
});

test("la onda de WhatsApp se define en globals.css y se repite sin fin", () => {
  const css = normalizado("app/globals.css");
  assert.match(css, /@keyframes onda-whatsapp\b/);
  assert.match(css, /\.onda-whatsapp \{[^}]*animation: onda-whatsapp [^;]*\binfinite\b/);
});

test("la regla global de movimiento reducido sigue en globals.css", () => {
  assert.match(normalizado("app/globals.css"), /@media \(prefers-reduced-motion: reduce\)/);
});
