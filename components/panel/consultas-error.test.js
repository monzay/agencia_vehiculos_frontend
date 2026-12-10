import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Tests de código fuente, como los de components/chat: node --test no carga JSX.
const carpeta = dirname(fileURLToPath(import.meta.url));
const cartel = readFileSync(join(carpeta, "consultas-error.jsx"), "utf8");
const panel = readFileSync(join(carpeta, "panel.jsx"), "utf8");

test("Falla la carga en Consultas", () => {
  // El cartel trae los dos botones y el motivo del error.
  assert.match(cartel, /export function ConsultasError\(\{[^}]*onReintentar[^}]*onVolver[^}]*\}\)/);
  assert.match(cartel, /onClick=\{onReintentar\}[\s\S]*?>\s*Reintentar\s*</);
  assert.match(cartel, /onClick=\{onVolver\}[\s\S]*?>\s*Volver\s*</);
  assert.match(cartel, /No se pudieron cargar los datos/);

  // El panel lo muestra con el error en Consultas: Reintentar vuelve a pedir los datos y Volver sale al panel con menú.
  assert.match(panel, /import \{ ConsultasError \} from "\.\/consultas-error"/);
  assert.match(panel, /error && seccion === "consultas"[\s\S]*?<ConsultasError/);
  const uso = panel.match(/<ConsultasError[\s\S]*?\/>/)[0];
  assert.match(uso, /onReintentar=\{cargar\}/);
  assert.match(uso, /onVolver=\{\(\) => setSeccion\(destinoVolver \?\? "resumen"\)\}/);
  // En las demás secciones el cartel de siempre sigue (ahí hay menú y cabecera).
  assert.match(panel, /error && seccion !== "consultas"/);
});

test("Reintentar que vuelve a fallar", () => {
  // `cargar` limpia el error al empezar y lo vuelve a poner si falla: el cartel (y sus dos botones) vuelve a aparecer.
  const cargar = panel.match(/const cargar = useCallback\(\(\) => \{[\s\S]*?\}, \[esAdmin\]\);/)[0];
  assert.match(cargar, /setError\(null\)/);
  assert.match(cargar, /\.catch\(\(e\) => setError\(e\.message\)\)/);
  // El cartel depende solo de `error`, no de cuántas veces se intentó.
  assert.doesNotMatch(panel.match(/error && seccion === "consultas"[^\n]*/)[0], /intento|reintent/i);
  // Los dos botones no se esconden mientras se muestra el cartel.
  assert.doesNotMatch(cartel, /disabled|hidden/);
});
