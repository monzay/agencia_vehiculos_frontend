import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// chat-web-whatsapp, tarea 31: la estructura de la charla del celular. Se leen las fuentes: el JSX no se monta en node:test.

const AQUI = dirname(fileURLToPath(import.meta.url));
const leer = (nombre) => readFileSync(join(AQUI, nombre), "utf8");
const consultas = leer("consultas.jsx");
const cabecera = leer("cabecera-celular.jsx");
const ficha = leer("ficha-consulta.jsx");
const chat = leer("chat-consulta.jsx");
const canal = leer("chat-canal.jsx");

test("La ficha es un diálogo modal con nombre, solo en el celular y sobre la charla", () => {
  assert.match(ficha, /role="dialog"/);
  assert.match(ficha, /aria-modal="true"/);
  assert.match(ficha, /aria-labelledby/);
  assert.match(ficha, /fixed inset-0 z-\[60\]/);
  assert.match(ficha, /md:hidden/);
  assert.match(ficha, /Volver a la charla/);
  assert.match(ficha, /Ficha de la consulta/);
  assert.match(ficha, /Escape/);
  assert.match(ficha, /BARRA_DISCRETA/);
});

test("La ficha tiene los bloques Estado y Datos de la consulta, con las fotos del usado", () => {
  assert.match(ficha, /Estado/);
  assert.match(ficha, /Datos de la consulta \(/);
  assert.match(ficha, /Fotos del usado/);
  assert.match(ficha, /MiniaturaUsado/);
  assert.match(ficha, /La atiende/);
});

test("La ficha trae las tres acciones grandes: la principal, WhatsApp y Actualizar", () => {
  assert.match(ficha, /Actualizar/);
  assert.match(ficha, /WhatsApp/);
  assert.match(ficha, /target="_blank"/);
  assert.match(ficha, /rel="noopener noreferrer"/);
});

test("La cabecera compacta es solo del celular y no pierde ninguna acción", () => {
  assert.match(cabecera, /md:hidden/);
  assert.match(cabecera, /Volver a las consultas/);
  assert.match(cabecera, /Ver la ficha de la consulta/);
  assert.match(cabecera, /Ver la ficha de la consulta: estado/);
  assert.match(cabecera, /aria-label="Más opciones"/);
  assert.match(cabecera, /aria-haspopup="menu"/);
  assert.match(cabecera, /aria-expanded/);
  assert.match(cabecera, /role="menu"/);
  assert.match(cabecera, /role="menuitem"/);
  assert.match(cabecera, /Ver ficha/);
  assert.match(cabecera, /Actualizar/);
  assert.match(cabecera, /accion\.texto/);
  assert.match(cabecera, /target="_blank"/);
  assert.match(cabecera, /rel="noopener noreferrer"/);
  assert.match(cabecera, /AvisoVendedor/);
});

test("La línea de estado es un botón y no lleva botones adentro", () => {
  const inicio = cabecera.indexOf("Ver la ficha de la consulta: estado");
  const cierre = cabecera.indexOf("</button>", inicio);
  const dentro = cabecera.slice(inicio, cierre);
  assert.ok(inicio > 0 && cierre > inicio);
  assert.doesNotMatch(dentro, /botonAtendido|<button/);
});

test("La cabecera de escritorio sigue, escondida en el celular", () => {
  assert.match(consultas, /className="hidden [^"]*md:block"/);
  assert.match(consultas, /<CabeceraCelular/);
  assert.match(consultas, /fichaAbierta/);
  assert.match(consultas, /setFichaDeId\(null\)/);
});

test("La ficha recibe los datos de la charla: el detalle se pide una sola vez", () => {
  assert.match(chat, /<FichaConsulta/);
  assert.match(chat, /fichaAbierta/);
  assert.match(chat, /onCerrarFicha/);
  assert.doesNotMatch(ficha, /obtenerConsulta/);
});

test("Con la ficha abierta, la charla y la cabecera quedan inertes: el foco no sale del diálogo", () => {
  assert.match(chat, /<div className="flex h-full min-h-0 min-w-0 flex-1 flex-col" inert=\{fichaAbierta\}>/);
  assert.match(cabecera, /inert=\{inactiva\}/);
  assert.match(consultas, /inactiva=\{fichaAbierta\}/);
  assert.match(consultas, /md:border-border" inert=\{fichaAbierta\}>/);
});

test("La barra de abajo: botón de canal dentro de la caja y selector existente sin duplicar la lógica", () => {
  assert.match(canal, /aria-haspopup/);
  assert.match(canal, /aria-expanded/);
  assert.match(canal, /botonDeCanal/);
  assert.match(canal, /<SelectorCanal/);
  assert.match(chat, /<CanalEnLaCaja/);
  assert.match(chat, /hidden md:block/);
  assert.match(chat, /role="status"/);
  assert.match(chat, /role="alert"/);
  assert.match(chat, /aria-label="Enviar"/);
  assert.match(chat, /quienAtiende/);
});

test("El botón de canal tiene un estilo para el tono neutro (sin canal) y no usa el icono de Web", () => {
  assert.match(canal, /tono === "neutro"/);
  assert.match(canal, /Icono = tono === "whatsapp" \? MessageCircle : tono === "neutro" \? CircleSlash : Globe/);
});

test("Los datos plegables no se muestran en el celular", () => {
  assert.match(chat, /<DatosPlegables/);
  assert.match(chat, /hidden md:block/);
});

// --- chat-web-whatsapp, tarea 36: el canal del asesor sin sorpresas ---

test("Sin ningún canal en el celular", () => {
  // Sin canal el botón dice "Sin canal" (botonDeCanal) y los motivos de las dos opciones quedan a la vista debajo de la caja.
  assert.match(canal, /!canal && /);
  assert.match(canal, /data-testid="motivos-sin-canal"/);
  assert.match(canal, /md:hidden/);
});

test("Cada opción lee su motivo", () => {
  assert.match(canal, /aria-describedby=\{!opcion\.habilitado \? `\$\{id\}-motivo-\$\{valor\}` : undefined\}/);
  assert.match(canal, /id=\{`\$\{id\}-motivo-\$\{valor\}`\}/);
  assert.doesNotMatch(canal, /idMotivo/);
});

test("La caja usa el canal y el aviso de siguienteCanal, y el aviso se borra solo tras un envío que sale bien", () => {
  assert.match(chat, /siguienteCanal\(/);
  assert.match(chat, /avisoTrasEnvio\(/);
  assert.doesNotMatch(chat, /eligidoVale/);
});
