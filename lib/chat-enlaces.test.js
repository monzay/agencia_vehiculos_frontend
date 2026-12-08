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
    "https://www.google.com/maps/place/Ortega+Automotores",
    "https://maps.app.goo.gl/abc123",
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
