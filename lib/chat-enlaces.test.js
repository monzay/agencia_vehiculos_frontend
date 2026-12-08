import { test } from "node:test";
import assert from "node:assert/strict";
import { partesDelTexto } from "./chat-enlaces.js";

const PAGINA = "localhost:3000";
const SITIO = "https://www.seaautomotores.com";
const opciones = { hostDeLaPagina: PAGINA, sitio: SITIO };

const soloTexto = (texto) => [{ tipo: "texto", texto }];
const enlaces = (partes) => partes.filter((parte) => parte.tipo === "enlace");

test("José pasa el catálogo", () => {
  const direccion = "https://www.seaautomotores.com/catalogo";
  const partes = partesDelTexto(`Tenemos más opciones en el catálogo completo: ${direccion}`, opciones);

  assert.deepEqual(partes, [
    { tipo: "texto", texto: "Tenemos más opciones en el catálogo completo: " },
    { tipo: "enlace", texto: direccion, href: "/catalogo" },
  ]);
});

test("El asesor pasa una ficha", () => {
  const direccion = "https://www.seaautomotores.com/catalogo/25";
  const partes = partesDelTexto(`Te paso la ficha: ${direccion}`, opciones);

  assert.deepEqual(partes, [
    { tipo: "texto", texto: "Te paso la ficha: " },
    { tipo: "enlace", texto: direccion, href: "/catalogo/25" },
  ]);
});

test("Punto al final de la dirección", () => {
  const direccion = "https://www.seaautomotores.com/catalogo";
  const partes = partesDelTexto(`Mirá el catálogo: ${direccion}.`, opciones);

  assert.deepEqual(partes, [
    { tipo: "texto", texto: "Mirá el catálogo: " },
    { tipo: "enlace", texto: direccion, href: "/catalogo" },
    { tipo: "texto", texto: "." },
  ]);
});

test("Direcciones que quedan como texto", () => {
  const direcciones = [
    "https://otro-sitio.com/catalogo",
    "https://www.seaautomotores.com.otro.com/catalogo",
    "https://seaautomotores.com/catalogo",
    "https://www.seaautomotores.com:8443/catalogo",
    "https://usuario@www.seaautomotores.com/catalogo",
    "https://usuario:clave@www.seaautomotores.com/catalogo",
    "javascript:alert(1)",
    "https://www.seaautomotores.com/admin",
    "https://www.seaautomotores.com/catalogo/abc",
    "https://www.seaautomotores.com/catalogo/25/fotos",
    "https://www.seaautomotores.com/catalogoextra",
    "http://www.google.com/maps/place/Ortega+Automotores",
    "https://www.google.com/url?q=https://www.google.com/maps",
    "https://www.google.com.evil.com/maps/place/x",
    "https://www.google.com/mapsx",
    "https://www.google.com/search?q=maps",
    "https://www.google.com:8443/maps/place/x",
    "https://usuario@www.google.com/maps/place/x",
    "https://maps.app.goo.gl",
    "https://maps.app.goo.gl/",
    "https://maps.app.goo.gl.evil.com/abc123",
    "https://goo.gl/abc123",
    "https://goo.gl/mapsx",
    "http://maps.app.goo.gl/abc123",
    "https://www.seaautomotores.co/catalogo",
    "https://ww.seaautomotores.com/catalogo",
    "https://www.seaautomotores.com.ar/catalogo",
    "https://wwww.seaautomotores.com/catalogo",
  ];

  for (const direccion of direcciones) {
    const texto = `Mirá esto: ${direccion}`;
    assert.deepEqual(partesDelTexto(texto, opciones), soloTexto(texto), direccion);
  }
});

test("José pasa la ubicación", () => {
  const mapa = "https://www.google.com/maps/place/Ortega+Automotores/@-24.2270298,-65.276844,735m/data=!3m2!1e3!4b1!4m6!3m5!1s0x941b06252ac47555:0xe747c33d117409e8!8m2!3d-24.2270298!4d-65.2742691!16s%2Fg%2F11c1p2wf7c?entry=ttu&g_ep=EgoyMDI2MTAxNC4wIKXMDSoASAFQAw%3D%3D";
  const partes = partesDelTexto(`Estamos acá: ${mapa}.`, opciones);

  assert.deepEqual(partes, [
    { tipo: "texto", texto: "Estamos acá: " },
    { tipo: "enlace", texto: mapa, href: new URL(mapa).href, externo: true },
    { tipo: "texto", texto: "." },
  ]);

  const corto = "https://maps.app.goo.gl/AbC123";
  assert.deepEqual(partesDelTexto(`Mapa: ${corto}`, opciones), [
    { tipo: "texto", texto: "Mapa: " },
    { tipo: "enlace", texto: corto, href: corto, externo: true },
  ]);
});

test("José pasa la ubicación: otras formas válidas del mapa", () => {
  for (const direccion of [
    "https://www.google.com/maps",
    "https://maps.google.com/maps?q=x",
    "https://www.google.com.ar/maps/place/x",
    "https://goo.gl/maps/abc",
  ]) {
    assert.deepEqual(partesDelTexto(direccion, opciones), [
      { tipo: "enlace", texto: direccion, href: new URL(direccion).href, externo: true },
    ], direccion);
  }
});

test("Direcciones que quedan como texto: la página y el sitio son exactos", () => {
  const texto = "http://localhost:3001/catalogo y https://www.localhost:3000/catalogo";

  assert.deepEqual(partesDelTexto(texto, opciones), soloTexto(texto));
});

test("El href es siempre la ruta relativa, sin consulta ni almohadilla ni barra final", () => {
  const partes = partesDelTexto("https://www.seaautomotores.com/catalogo/7/?utm=x#fotos", opciones);

  assert.deepEqual(enlaces(partes), [
    { tipo: "enlace", texto: "https://www.seaautomotores.com/catalogo/7/?utm=x#fotos", href: "/catalogo/7" },
  ]);
});

test("Puntuación pegada al final queda fuera del enlace", () => {
  const direccion = "https://www.seaautomotores.com/catalogo/25";

  for (const signo of [".", ",", ")", "!", "?", ":", ";"]) {
    const partes = partesDelTexto(`(mirá ${direccion}${signo}`, opciones);
    assert.deepEqual(enlaces(partes), [{ tipo: "enlace", texto: direccion, href: "/catalogo/25" }], signo);
    assert.deepEqual(partes.at(-1), { tipo: "texto", texto: signo }, signo);
  }
});

test("Punto al final de la dirección: varios signos seguidos quedan fuera del enlace", () => {
  const direccion = "https://www.seaautomotores.com/catalogo";

  for (const signos of [").", "?!", "!!", ").", ");", "?!."]) {
    const partes = partesDelTexto(`(Mirá ${direccion}${signos}`, opciones);
    assert.deepEqual(partes, [
      { tipo: "texto", texto: "(Mirá " },
      { tipo: "enlace", texto: direccion, href: "/catalogo" },
      { tipo: "texto", texto: signos },
    ], signos);
  }
});

test("La página donde se ve el chat también vale", () => {
  const partes = partesDelTexto("http://localhost:3000/catalogo", opciones);

  assert.deepEqual(partes, [{ tipo: "enlace", texto: "http://localhost:3000/catalogo", href: "/catalogo" }]);
});

test("Dos enlaces en el mismo mensaje", () => {
  const partes = partesDelTexto("https://www.seaautomotores.com/catalogo/1 y https://www.seaautomotores.com/catalogo/2", opciones);

  assert.deepEqual(partes, [
    { tipo: "enlace", texto: "https://www.seaautomotores.com/catalogo/1", href: "/catalogo/1" },
    { tipo: "texto", texto: " y " },
    { tipo: "enlace", texto: "https://www.seaautomotores.com/catalogo/2", href: "/catalogo/2" },
  ]);
});

test("Texto vacío da una lista vacía y sin enlaces da una sola parte", () => {
  assert.deepEqual(partesDelTexto("", opciones), []);
  assert.deepEqual(partesDelTexto("Hola, ¿qué tal?", opciones), soloTexto("Hola, ¿qué tal?"));
});

test("Sin sitio configurado", () => {
  const texto = "http://localhost:3000/catalogo y https://www.seaautomotores.com/catalogo";
  const esperado = [
    { tipo: "enlace", texto: "http://localhost:3000/catalogo", href: "/catalogo" },
    { tipo: "texto", texto: " y https://www.seaautomotores.com/catalogo" },
  ];

  for (const sitio of [undefined, "", "no es una url", "ftp://www.seaautomotores.com", "javascript:alert(1)"]) {
    assert.deepEqual(partesDelTexto(texto, { hostDeLaPagina: PAGINA, sitio }), esperado, String(sitio));
  }
  assert.deepEqual(partesDelTexto(texto, { hostDeLaPagina: PAGINA }), esperado);
});
