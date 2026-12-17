import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { ENLACES_NAVEGACION, ENLACES_PIE, ENLACES_SOCIALES } from "../../lib/constantes.js";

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

test("el texto del encabezado va en una sola columna, alineado a la izquierda", () => {
  const heroe = fuente("components/inicio/seccion-heroe.jsx");
  const bloque = heroe.match(/className="(relative z-10 [^"]*)"/);
  assert.ok(bloque, "falta el bloque de texto del encabezado");
  assert.doesNotMatch(bloque[1], /\bmt-auto\b/);
  assert.doesNotMatch(bloque[1], /\blg:flex-row\b/);
  assert.doesNotMatch(bloque[1], /\blg:justify-between\b/);
  assert.doesNotMatch(bloque[1], /\blg:items-end\b/);
  assert.match(bloque[1], /\bflex-col\b/);
  assert.match(bloque[1], /\blg:justify-center\b/);
});

test("desde lg la foto se corre a la derecha y el velo es lateral", () => {
  const heroe = fuente("components/inicio/seccion-heroe.jsx");
  assert.match(heroe, /lg:w-\[125%\]/);
  assert.ok(heroe.includes("linear-gradient(to right,"));
  assert.ok(heroe.includes("min(100svh,80vw)"));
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

test("Servicios se ve en una columna y, desde lg, en doce con bloques de 7, 5, 5 y 7", () => {
  const servicios = fuente("components/inicio/seccion-servicios.jsx");
  assert.match(servicios, /grid-cols-1[^"]*lg:grid-cols-12/);
  assert.doesNotMatch(servicios, /lg:grid-cols-3/);
  const anchos = [...servicios.matchAll(/lg:col-span-(\d+)/g)].map((m) => m[1]);
  assert.deepEqual(anchos, ["7", "5", "5", "7"]);
});

test("Servicios titula 'Todo lo que necesitás' sin bajada, sin numeración ni íconos", () => {
  const servicios = fuente("components/inicio/seccion-servicios.jsx");
  assert.match(servicios, /<h2[^>]*>\s*Todo lo que necesitás\s*<\/h2>/);
  assert.doesNotMatch(servicios, /En un solo lugar/);
  assert.doesNotMatch(servicios, /lucide-react/);
  assert.doesNotMatch(servicios, /padStart/);
  assert.doesNotMatch(servicios, /overflow-hidden/);
});

// ── Rediseño: tipografía, Servicios en bloques y fondo que cambia ──────────

const FONDOS_POR_SECCION = {
  "seccion-heroe": "vino",
  "seccion-catalogo": "bordo",
  "seccion-servicios": "granate",
  "seccion-entregas": "bordo",
  "seccion-nosotros": "rojo",
  "seccion-como-comprar": "bordo",
  "seccion-preguntas": "vino",
  "seccion-contacto": "rojo",
};

// Devuelve el texto que está entre las llaves balanceadas que siguen a `encabezado`.
const bloque = (css, encabezado) => {
  const inicio = css.indexOf(encabezado);
  assert.notEqual(inicio, -1, `falta ${encabezado}`);
  const abre = css.indexOf("{", inicio);
  let profundidad = 0;
  for (let i = abre; i < css.length; i++) {
    if (css[i] === "{") profundidad++;
    if (css[i] === "}" && --profundidad === 0) return css.slice(abre + 1, i);
  }
  throw new Error(`llaves sin cerrar en ${encabezado}`);
};

const cssSinComentarios = () => normalizado("app/globals.css").replace(/\/\*.*?\*\//g, "");

test("la portada usa el contenedor del fondo cambiante con la clase portada-roja", () => {
  const pagina = fuente("app/page.jsx");
  assert.match(pagina, /<FondoCambiante\b[^>]*portada-roja/);
  assert.ok(existsSync(ruta("components/inicio/fondo-cambiante.jsx")));
});

test("el fondo cambiante observa las secciones con una línea a media pantalla", () => {
  const codigo = fuente("components/inicio/fondo-cambiante.jsx");
  assert.match(codigo, /^"use client"/);
  assert.match(codigo, /new IntersectionObserver/);
  assert.match(codigo, /section\[data-fondo\]/);
  assert.match(codigo, /-50% 0px -50% 0px/);
  assert.match(codigo, /\.disconnect\(\)/);
});

test("cada sección de la portada declara su fondo", () => {
  for (const [archivo, fondo] of Object.entries(FONDOS_POR_SECCION)) {
    assert.match(
      fuente(`components/inicio/${archivo}.jsx`),
      new RegExp(`<section\\b[^>]*data-fondo="${fondo}"`),
      archivo,
    );
  }
  assert.doesNotMatch(fuente("components/inicio/seccion-pie.jsx"), /data-fondo/);
});

test("globals.css define los cuatro tonos y el main cambia de color por data-fondo", () => {
  const css = cssSinComentarios();
  for (const [nombre, valor] of [
    ["vino", "#3a0510"],
    ["bordo", "#6d0a1c"],
    ["granate", "#4d0715"],
    ["rojo-fondo", "#b80d24"],
  ]) {
    assert.match(css, new RegExp(`--${nombre}: ${valor}`), nombre);
  }
  for (const fondo of ["vino", "bordo", "granate", "rojo"]) {
    assert.match(css, new RegExp(`\\.portada-roja\\[data-fondo="${fondo}"\\]`), fondo);
  }
  assert.match(css, /transition: background-color 0?\.9s/);
});

test("ninguna regla de la portada roja queda fuera de .portada-roja", () => {
  const css = cssSinComentarios();
  const selectores = [...css.matchAll(/([^{}@;]+)\{/g)].map((m) => m[1].trim());
  const propios = selectores.filter((s) => /data-fondo|\.servicio\b/.test(s));
  assert.ok(propios.length > 0);
  for (const selector of propios) {
    for (const parte of selector.split(",")) {
      assert.match(parte, /\.portada-roja\b/, `selector suelto: ${parte.trim()}`);
    }
  }
});

test("las fuentes Barlow viven en el módulo compartido y no en el layout global", () => {
  const modulo = fuente("lib/fuentes-portada.js");
  assert.match(modulo, /next\/font\/google/);
  assert.match(modulo, /Barlow_Condensed\(/);
  assert.match(modulo, /--font-barlow-condensed/);
  assert.match(modulo, /--font-barlow"/);
  assert.doesNotMatch(fuente("app/layout.jsx"), /Barlow/);
});

test("la animación de Servicios solo corre con soporte de view() y sin pedido de menos movimiento", () => {
  // El encabezado del @supports también dice "animation-timeline:"; se lo nombra aparte para no contarlo.
  const css = cssSinComentarios()
    .replaceAll("@supports (animation-timeline: view())", "@supports (soporte)")
    .replace(/@media \(prefers-reduced-motion: no-preference\) \{ @supports \(animation-timeline: scroll\(\)\) \{.*?\} \} \}/, "");
  const sinMovimientoReducido = bloque(css, "@media (prefers-reduced-motion: no-preference)");
  const conSoporte = bloque(sinMovimientoReducido, "@supports (soporte)");
  assert.match(conSoporte, /animation-timeline:/);
  assert.equal(
    (css.match(/animation-timeline:/g) || []).length,
    (conSoporte.match(/animation-timeline:/g) || []).length,
    "hay un animation-timeline fuera del bloque protegido",
  );
});

test("los títulos de varias líneas tienen aire para las tildes y tienen escala reducida en columnas angostas", () => {
  const css = cssSinComentarios();
  assert.match(css, /\.portada-roja h2, \.portada-roja h3 \{ line-height: 1; \}/);
  assert.match(css, /\.portada-roja #preguntas h2 \{ font-size: clamp\(/);
  assert.match(css, /\.portada-roja #nosotros h2 \{ font-size: clamp\(/);
});

test("las preguntas del acordeón le ganan a .font-display y el nombre de la tarjeta tiene cuerpo contenido", () => {
  const css = cssSinComentarios();
  assert.match(css, /\.portada-roja summary h3\.font-display \{[^}]*font-weight: 700/);
  assert.match(css, /\.portada-roja \.tarjeta-vehiculo h3 \{ font-size: clamp\(1\.5rem, 2vw, 1\.75rem\); line-height: 1\.05; \}/);
});

test("el botón de Contacto es blanco y los botones de la portada van en negrita", () => {
  const css = cssSinComentarios();
  assert.match(css, /\.portada-roja #contacto \.bg-brand\.text-white \{ background-color: #fff; color: var\(--vino\); \}/);
  assert.match(css, /\.portada-roja #contacto a\.bg-brand\.text-white:is\(:hover, :focus-visible\)[^{]*\{ background-color: var\(--asfalto\); color: #fff; \}/);
  assert.match(css, /\.portada-roja \.bg-brand\.text-white \{[^}]*font-weight: 700/);
  assert.match(fuente("components/inicio/seccion-heroe.jsx"), /variant="outline"[\s\S]*?font-bold/);
});

test("los componentes compartidos con el catálogo no se visten desde sus archivos", () => {
  for (const archivo of ["tarjeta-vehiculo", "encabezado-seccion", "navegacion", "seccion-pie", "boton-whatsapp"]) {
    assert.doesNotMatch(fuente(`components/inicio/${archivo}.jsx`), /portada-roja|data-fondo/, archivo);
  }
});

test("Quiénes somos tiene el título nuevo y no nombra la garantía", () => {
  const nosotros = fuente("components/inicio/seccion-nosotros.jsx");
  assert.match(nosotros, /Una familia jujeña\s*<br \/>\s*que te acompaña\./);
  assert.doesNotMatch(nosotros, /garant[ií]a/i);
});

test("Quiénes somos dice los tres párrafos nuevos", () => {
  const nosotros = normalizado("components/inicio/seccion-nosotros.jsx");
  for (const parrafo of [
    "En Ortega Automotores te atiende una familia de Jujuy. Tenemos salón de ventas en San Salvador, con autos, camionetas y motos, 0 km y usados.",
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

test("los textos que ve el cliente no tienen palabras en inglés", () => {
  const carpetas = ["components/inicio", "components/catalogo"];
  for (const carpeta of carpetas) {
    const archivos = readdirSync(ruta(carpeta)).filter((n) => n.endsWith(".jsx") && !n.includes(".test."));
    assert.ok(archivos.length > 0, carpeta);
    for (const archivo of archivos) {
      const visible = fuente(`${carpeta}/${archivo}`)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:])\/\/.*$/gm, "$1")
        .replace(/\/images\/[^"'`\s)]*/g, "");
      assert.doesNotMatch(visible, /showroom/i, `${carpeta}/${archivo}: showroom`);
      assert.doesNotMatch(visible, /\bonline\b/i, `${carpeta}/${archivo}: online`);
      assert.doesNotMatch(visible, /rotulo="Stock"/, `${carpeta}/${archivo}: Stock`);
      assert.doesNotMatch(visible, /titulo="Email"/, `${carpeta}/${archivo}: Email`);
    }
  }
});

test("las redes sociales de Ortega tienen su enlace real, en orden", () => {
  assert.deepEqual(ENLACES_SOCIALES, [
    { name: "Instagram", href: "https://www.instagram.com/ortega_automotores.ar/" },
    { name: "Facebook", href: "https://www.facebook.com/Ortegaautomotores" },
    { name: "TikTok", href: "https://www.tiktok.com/@ortega_automotores" },
  ]);
});

test("Contacto y el pie usan RedesSociales, que abre en pestaña nueva y sin referrer", () => {
  assert.match(fuente("components/inicio/seccion-contacto.jsx"), /<RedesSociales\b/);
  assert.match(fuente("components/inicio/seccion-pie.jsx"), /<RedesSociales\b/);
  const redes = fuente("components/inicio/redes-sociales.jsx");
  assert.match(redes, /target="_blank"/);
  assert.match(redes, /rel="noopener noreferrer"/);
  assert.doesNotMatch(redes, /^"use client"/);
});

test("la barra de arriba no tiene Financiación y el pie conserva el enlace a las cuotas", () => {
  assert.deepEqual(
    ENLACES_NAVEGACION.map((e) => e.name),
    ["Catálogo", "Cómo comprar", "Entregas", "Nosotros", "Contacto"],
  );
  const enlacesPie = Object.values(ENLACES_PIE).flat();
  assert.ok(enlacesPie.some((e) => e.name === "Consultar mis cuotas" && e.href === "/financiacion"));
});
