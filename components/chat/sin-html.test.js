import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CARPETAS = ["components/chat", "app/chat"];
const ES_CODIGO = /\.(jsx?|tsx?|mjs)$/;
const ES_TEST = /\.test\.[cm]?js$/;

const PROHIBIDOS = [
  { nombre: "dangerouslySetInnerHTML", patron: /dangerouslySetInnerHTML/ },
  { nombre: "innerHTML", patron: /\.\s*innerHTML|\binnerHTML\s*[=:]/ },
  { nombre: "outerHTML", patron: /outerHTML/ },
  { nombre: "insertAdjacentHTML", patron: /insertAdjacentHTML/ },
  { nombre: "document.write", patron: /document\s*\.\s*write/ },
  // Un href o src armado con el texto de un mensaje (`href={mensaje.texto}`, `src={`...${texto}`}`).
  { nombre: "href/src armado con el texto del mensaje", patron: /\b(href|src)\s*=\s*\{[^}]*\btexto\b/ },
  { nombre: "href/src armado con el texto del mensaje", patron: /\b(href|src)\s*=\s*\{[^}]*\.texto\b/ },
];

function archivosDe(carpeta) {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return archivosDe(ruta);
    return ES_CODIGO.test(nombre) && !ES_TEST.test(nombre) ? [ruta] : [];
  });
}

function infracciones(codigo) {
  return PROHIBIDOS.filter(({ patron }) => patron.test(codigo)).map(({ nombre }) => nombre);
}

test("Un mensaje con HTML", () => {
  // El detector tiene que detectar: si no, un test en verde no probaría nada.
  assert.ok(infracciones("<div dangerouslySetInnerHTML={{ __html: m.texto }} />").includes("dangerouslySetInnerHTML"));
  assert.ok(infracciones("nodo.innerHTML = texto").includes("innerHTML"));
  assert.ok(infracciones("<a href={mensaje.texto}>").length > 0);
  assert.ok(infracciones("<span className=\"whitespace-pre-wrap\">{mensaje.texto}</span>").length === 0, "mostrar el texto como hijo de React está bien");

  for (const carpeta of CARPETAS) {
    assert.ok(existsSync(join(RAIZ, carpeta)), `no hay componentes del chat: falta la carpeta ${carpeta}`);
  }
  const archivos = CARPETAS.flatMap((carpeta) => archivosDe(join(RAIZ, carpeta)));
  assert.ok(archivos.length > 0, "no hay componentes del chat: las carpetas están vacías");
  assert.ok(
    archivos.some((ruta) => ruta.includes("burbuja")),
    "no hay componentes del chat: falta la burbuja (components/chat/burbuja.jsx)"
  );

  const encontradas = archivos.flatMap((ruta) => infracciones(readFileSync(ruta, "utf8")).map((nombre) => `${relative(RAIZ, ruta)}: ${nombre}`));
  assert.deepEqual(encontradas, [], "el texto de un mensaje se muestra siempre como texto");
});

test("Íconos sin emojis", () => {
  const archivos = archivosDe(join(RAIZ, "components/chat"));
  assert.ok(archivos.length > 0);
  const emojis = /📷|🎤|➤|✕/;
  const encontrados = archivos.filter((ruta) => emojis.test(readFileSync(ruta, "utf8"))).map((ruta) => relative(RAIZ, ruta));
  assert.deepEqual(encontrados, [], "los íconos son SVG de lucide-react, no emojis");
});

test("José y el asesor seguidos", () => {
  const archivos = CARPETAS.flatMap((carpeta) => archivosDe(join(RAIZ, carpeta)));
  const conEtiqueta = archivos.filter((ruta) => readFileSync(ruta, "utf8").includes("Asesor de Ortega Automotores")).map((ruta) => relative(RAIZ, ruta));
  assert.deepEqual(conEtiqueta, [], "el mensaje del asesor no lleva etiqueta");

  const burbuja = readFileSync(join(RAIZ, "components/chat/burbuja.jsx"), "utf8");
  assert.ok(burbuja.includes("Ortega Automotores:"), "el lector de pantalla oye \"Ortega Automotores:\"");
  assert.ok(!burbuja.includes(">José:<"), "José ya no se anuncia aparte del asesor");
});
