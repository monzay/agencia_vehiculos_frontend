import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// chat-web-whatsapp, tarea 43: el semáforo dice de quién es el CUIL. Se lee la fuente: el JSX no se monta en node:test.

const AQUI = dirname(fileURLToPath(import.meta.url));
const comun = readFileSync(join(AQUI, "consulta-comun.jsx"), "utf8");
const semaforo = comun.slice(comun.indexOf("export function SemaforoCredito"), comun.indexOf("// Qué pasó con la consulta después de Avanzar"));

test("el semáforo muestra de quién es el CUIL", () => {
  assert.ok(semaforo.length > 0, "no se encontró SemaforoCredito");
  assert.match(comun, /import \{ textoDelTitular \} from "@\/lib\/credito-titular"/);
  // Lo muestra junto al semáforo, como el "a nombre de…".
  assert.match(semaforo, /textoDelTitular\(credito\.titular\)/);
  assert.match(semaforo, /\{deQuien && <span className="text-\[10px\] text-muted-foreground">\{deQuien\}<\/span>\}/);
  // El aviso del title ya no manda a verificar con quien escribió cuando el CUIL es de otra persona.
  assert.match(semaforo, /verificá que sea su \$\{credito\.titular\}/);
  assert.match(semaforo, /la persona que hace el trámite/);
  assert.match(semaforo, /verificá que sea quien escribió/, "sin titular, el aviso de siempre");
});
