import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fuente = (relativa) => readFileSync(new URL(`../../${relativa}`, import.meta.url), "utf8");
const cssSinComentarios = () => fuente("app/globals.css").replace(/\s+/g, " ").replace(/\/\*.*?\*\//g, "");

const PAGINAS = ["app/catalogo/page.jsx", "app/catalogo/[ref]/page.jsx"];

for (const pagina of PAGINAS) {
  test(`${pagina} lleva portada-roja, fondo-corrido y fondo bordó en el main`, () => {
    const main = fuente(pagina).match(/<main\b[^>]*>/);
    assert.ok(main, "falta el <main>");
    assert.match(main[0], /data-fondo="bordo"/);
    assert.match(main[0], /\bportada-roja\b/);
    assert.match(main[0], /\bfondo-corrido\b/);
    assert.match(main[0], /\$\{clasesFuentesPortada\}/);
  });

  test(`${pagina} usa el módulo de fuentes compartido`, () => {
    assert.match(fuente(pagina), /import \{ clasesFuentesPortada \} from "@\/lib\/fuentes-portada"/);
  });
}

test("el módulo de fuentes define Barlow y Barlow Condensed y exporta las clases", () => {
  const modulo = fuente("lib/fuentes-portada.js");
  assert.match(modulo, /next\/font\/google/);
  assert.match(modulo, /--font-barlow-condensed/);
  assert.match(modulo, /export const clasesFuentesPortada/);
});

test("la portada usa el módulo de fuentes y ya no declara las suyas", () => {
  const pagina = fuente("app/page.jsx");
  assert.match(pagina, /clasesFuentesPortada/);
  assert.doesNotMatch(pagina, /next\/font\/google/);
});

test("animation-timeline: scroll() solo corre sin movimiento reducido y con soporte", () => {
  const css = cssSinComentarios();
  const abre = css.indexOf("@media (prefers-reduced-motion: no-preference) { @supports (animation-timeline: scroll())");
  assert.notEqual(abre, -1, "falta el bloque protegido de scroll()");
  const total = (css.match(/animation-timeline: scroll\(\)/g) || []).length;
  // El encabezado del @supports también lo nombra: se descuenta.
  assert.equal(total, 2, "scroll() fuera del bloque protegido");
  assert.match(css, /@keyframes fondo-recorre/);
  assert.match(css, /\.portada-roja\.fondo-corrido \{[^}]*animation: fondo-recorre linear both/);
});

test("/privacidad no lleva portada-roja", () => {
  assert.doesNotMatch(fuente("app/privacidad/page.jsx"), /portada-roja/);
});

test("la tarjeta de vehículo lleva la clase tarjeta-vehiculo y el CSS la usa", () => {
  assert.match(fuente("components/inicio/tarjeta-vehiculo.jsx"), /className=\{`[^`]*\btarjeta-vehiculo\b/);
  assert.match(cssSinComentarios(), /\.portada-roja \.tarjeta-vehiculo h3 \{/);
});

test("el listado y la ficha llevan sus clases de título", () => {
  assert.match(fuente("components/catalogo/contenido-catalogo.jsx"), /<section className="[^"]*\blistado\b/);
  assert.match(fuente("components/catalogo/detalle-vehiculo.jsx"), /<section className="[^"]*\bficha\b/);
  const css = cssSinComentarios();
  assert.match(css, /\.portada-roja \.listado h2 \{ font-size: clamp\(3rem, 6\.5vw, 6rem\); \}/);
  assert.match(css, /\.portada-roja \.ficha h1 \{ font-size: clamp\(2\.75rem, 5vw, 4\.75rem\); line-height: 1; \}/);
});

test("los rótulos del catálogo ya no usan 10px", () => {
  for (const archivo of ["detalle-vehiculo", "situacion-vehiculo"]) {
    assert.doesNotMatch(fuente(`components/catalogo/${archivo}.jsx`), /text-\[10px\]/, archivo);
  }
});

test("el error del listado usa el gris con contraste", () => {
  assert.doesNotMatch(fuente("components/catalogo/contenido-catalogo.jsx"), /muted-foreground\/60/);
});

test("los precios en letra display llevan espaciado entre dígitos", () => {
  assert.match(cssSinComentarios(), /\.portada-roja :is\(p, dd\)\.font-display \{ letter-spacing: 0\.02em; \}/);
});
