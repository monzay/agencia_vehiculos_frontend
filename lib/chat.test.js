import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLAVE_CREDENCIAL,
  archivoAEnvio,
  crearClienteChat,
  crearLector,
  enviarConReintento,
  fotosDeLaBurbuja,
  horaCorta,
  juntarMensajes,
  sinReflejados,
  nuevoIdDeMensaje,
} from "./chat.js";

const BASE = "http://api.test";
const BLOB = "https://abc123.public.blob.vercel-storage.com";

// --- Dobles: nada de red, almacenamiento, documento ni reloj reales ---

function almacenFalso(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => datos.set(clave, String(valor)),
    removeItem: (clave) => datos.delete(clave),
  };
}

/** `fetch` falso: responde en orden con { status, cuerpo } y guarda los pedidos. */
function fetchFalso(...respuestas) {
  const pedidos = [];
  const fetch = async (url, opciones = {}) => {
    pedidos.push({ url, metodo: opciones.method ?? "GET", encabezados: opciones.headers ?? {}, cuerpo: opciones.body ? JSON.parse(opciones.body) : undefined });
    const siguiente = respuestas.shift();
    if (siguiente instanceof Error) throw siguiente;
    const { status = 200, cuerpo = {} } = siguiente ?? {};
    return { ok: status >= 200 && status < 300, status, json: async () => cuerpo };
  };
  return { fetch, pedidos };
}

function documentoFalso(estado = "visible") {
  const oyentes = new Set();
  return {
    visibilityState: estado,
    addEventListener: (tipo, fn) => tipo === "visibilitychange" && oyentes.add(fn),
    removeEventListener: (tipo, fn) => tipo === "visibilitychange" && oyentes.delete(fn),
    cambiarA(nuevo) {
      this.visibilityState = nuevo;
      [...oyentes].forEach((fn) => fn());
    },
    get oyentes() {
      return oyentes.size;
    },
  };
}

function relojFalso() {
  let siguiente = 1;
  const pendientes = new Map();
  return {
    setTimeout: (fn, ms) => {
      const id = siguiente++;
      pendientes.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => pendientes.delete(id),
    get pendientes() {
      return [...pendientes.values()];
    },
    disparar() {
      const lista = [...pendientes.entries()];
      lista.forEach(([id]) => pendientes.delete(id));
      lista.forEach(([, { fn }]) => fn());
    },
  };
}

const vaciarMicrotareas = () => new Promise((resolver) => setImmediate(resolver));

const mensaje = (id, extra = {}) => ({ id: String(id), direccion: "saliente", autor: "jose", texto: `m${id}`, fotos: null, hora: "2026-12-07T17:05:00Z", ...extra });

// --- Cliente: entrar, verificar, leer, enviar ---

test("entrar guarda la credencial solo cuando el estado es ok", async () => {
  const almacen = almacenFalso();
  const { fetch, pedidos } = fetchFalso(
    { cuerpo: { ok: true, estado: "ok", credencial: "cred-1" } },
    { cuerpo: { ok: true, estado: "verificar" } },
    { cuerpo: { ok: true, estado: "vencido" } }
  );
  const cliente = crearClienteChat({ fetch, base: BASE, almacen });

  const ok = await cliente.entrar("codigo-abc");
  assert.equal(ok.estado, "ok");
  assert.equal(almacen.getItem(CLAVE_CREDENCIAL), "cred-1");
  assert.equal(cliente.credencial(), "cred-1");
  assert.equal(pedidos[0].url, `${BASE}/api/chat/entrar`);
  assert.equal(pedidos[0].metodo, "POST");
  assert.deepEqual(pedidos[0].cuerpo, { codigo: "codigo-abc" });

  const almacenVacio = almacenFalso();
  const otro = crearClienteChat({ fetch: fetchFalso({ cuerpo: { ok: true, estado: "verificar" } }).fetch, base: BASE, almacen: almacenVacio });
  assert.equal((await otro.entrar("x")).estado, "verificar");
  assert.equal(almacenVacio.getItem(CLAVE_CREDENCIAL), null);

  const vencido = crearClienteChat({ fetch: fetchFalso({ cuerpo: { ok: true, estado: "vencido" } }).fetch, base: BASE, almacen: almacenVacio });
  assert.equal((await vencido.entrar("x")).estado, "vencido");
  assert.equal(almacenVacio.getItem(CLAVE_CREDENCIAL), null);
});

test("entrar manda la credencial guardada en Authorization: Bearer", async () => {
  const { fetch, pedidos } = fetchFalso({ cuerpo: { ok: true, estado: "ok", credencial: "nueva" } });
  const cliente = crearClienteChat({ fetch, base: BASE, almacen: almacenFalso({ [CLAVE_CREDENCIAL]: "guardada" }) });

  await cliente.entrar("codigo");

  assert.equal(pedidos[0].encabezados.Authorization, "Bearer guardada");
});

test("verificar guarda la credencial con ok y no la guarda con no_coincide", async () => {
  const almacen = almacenFalso();
  const { fetch, pedidos } = fetchFalso(
    { cuerpo: { ok: true, estado: "no_coincide" } },
    { cuerpo: { ok: true, estado: "ok", credencial: "cred-9" } }
  );
  const cliente = crearClienteChat({ fetch, base: BASE, almacen });

  assert.equal((await cliente.verificar("c", "388 123-4567")).estado, "no_coincide");
  assert.equal(almacen.getItem(CLAVE_CREDENCIAL), null);
  assert.equal((await cliente.verificar("c", "388 512-9241")).estado, "ok");
  assert.equal(almacen.getItem(CLAVE_CREDENCIAL), "cred-9");
  assert.equal(pedidos[0].url, `${BASE}/api/chat/verificar`);
  assert.deepEqual(pedidos[1].cuerpo, { codigo: "c", telefono: "388 512-9241" });
});

test("leer pide los mensajes desde el id con la credencial", async () => {
  const mensajes = [mensaje(5), mensaje(6)];
  const { fetch, pedidos } = fetchFalso({ cuerpo: { ok: true, mensajes, hayMas: true } });
  const cliente = crearClienteChat({ fetch, base: BASE, almacen: almacenFalso({ [CLAVE_CREDENCIAL]: "cred" }) });

  const lectura = await cliente.leer(4);

  assert.deepEqual(lectura, { mensajes, hayMas: true });
  assert.equal(pedidos[0].url, `${BASE}/api/chat/mensajes?desde=4`);
  assert.equal(pedidos[0].metodo, "GET");
  assert.equal(pedidos[0].encabezados.Authorization, "Bearer cred");
});

test("un 401 al leer olvida la credencial y lanza vencido", async () => {
  const almacen = almacenFalso({ [CLAVE_CREDENCIAL]: "cred" });
  const cliente = crearClienteChat({ fetch: fetchFalso({ status: 401, cuerpo: { ok: false } }).fetch, base: BASE, almacen });

  await assert.rejects(cliente.leer(0), (error) => error instanceof Error && error.vencido === true);
  assert.equal(almacen.getItem(CLAVE_CREDENCIAL), null);
  assert.equal(cliente.credencial(), null);
});

test("un 401 al enviar olvida la credencial y lanza vencido", async () => {
  const almacen = almacenFalso({ [CLAVE_CREDENCIAL]: "cred" });
  const cliente = crearClienteChat({ fetch: fetchFalso({ status: 401, cuerpo: { ok: false } }).fetch, base: BASE, almacen });

  await assert.rejects(cliente.enviar({ id: nuevoIdDeMensaje(), desde: 0, texto: "hola" }), (error) => error.vencido === true);
  assert.equal(almacen.getItem(CLAVE_CREDENCIAL), null);
});

test("enviar hace POST de los mensajes y devuelve la lectura que trae la respuesta", async () => {
  const id = nuevoIdDeMensaje();
  const { fetch, pedidos } = fetchFalso({ cuerpo: { ok: true, mensajes: [mensaje(7)] } });
  const cliente = crearClienteChat({ fetch, base: BASE, almacen: almacenFalso({ [CLAVE_CREDENCIAL]: "cred" }) });

  const respuesta = await cliente.enviar({ id, desde: 6, texto: "hola" });

  assert.deepEqual(respuesta.mensajes, [mensaje(7)]);
  assert.equal(pedidos[0].url, `${BASE}/api/chat/mensajes`);
  assert.equal(pedidos[0].metodo, "POST");
  assert.deepEqual(pedidos[0].cuerpo, { id, desde: 6, texto: "hola" });
  assert.equal(pedidos[0].encabezados.Authorization, "Bearer cred");
});

test("enviar con un 5xx lanza un error con el status y con un 4xx también", async () => {
  const cliente = (status) =>
    crearClienteChat({ fetch: fetchFalso({ status, cuerpo: { ok: false } }).fetch, base: BASE, almacen: almacenFalso({ [CLAVE_CREDENCIAL]: "c" }) });

  await assert.rejects(cliente(503).enviar({ id: "a", desde: 0, texto: "x" }), (error) => error.status === 503 && !error.vencido);
  await assert.rejects(cliente(429).enviar({ id: "a", desde: 0, texto: "x" }), (error) => error.status === 429 && !error.vencido);
});

test("nuevoIdDeMensaje arma un UUID distinto cada vez", () => {
  const a = nuevoIdDeMensaje();
  const b = nuevoIdDeMensaje();

  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.notEqual(a, b);
});

// --- enviarConReintento ---

function clienteQueFalla(...resultados) {
  const llamadas = [];
  return {
    llamadas,
    async enviar(mensajeEnviado) {
      llamadas.push(mensajeEnviado);
      const resultado = resultados.shift();
      if (resultado instanceof Error) throw resultado;
      return resultado;
    },
  };
}
const errorHttp = (status, extra = {}) => Object.assign(new Error(`HTTP ${status}`), { status, ...extra });
const sinEspera = async () => {};

test("un reintento por error de red o 5xx manda el mismo id", async () => {
  const cliente = clienteQueFalla(new TypeError("fetch failed"), errorHttp(502), { mensajes: [mensaje(9)] });
  const original = { id: "id-fijo", desde: 3, texto: "hola" };

  const respuesta = await enviarConReintento(cliente, original, { intentos: 3, esperar: sinEspera });

  assert.deepEqual(respuesta, { mensajes: [mensaje(9)] });
  assert.equal(cliente.llamadas.length, 3);
  assert.deepEqual(cliente.llamadas.map((m) => m.id), ["id-fijo", "id-fijo", "id-fijo"]);
});

test("un 4xx no se reintenta", async () => {
  for (const status of [400, 409, 429]) {
    const cliente = clienteQueFalla(errorHttp(status), { mensajes: [] });
    await assert.rejects(enviarConReintento(cliente, { id: "a", desde: 0, texto: "x" }, { esperar: sinEspera }), (error) => error.status === status);
    assert.equal(cliente.llamadas.length, 1, `el ${status} no se reintenta`);
  }
});

test("el enlace vencido no se reintenta", async () => {
  const cliente = clienteQueFalla(errorHttp(401, { vencido: true }), { mensajes: [] });

  await assert.rejects(enviarConReintento(cliente, { id: "a", desde: 0, texto: "x" }, { esperar: sinEspera }), (error) => error.vencido === true);
  assert.equal(cliente.llamadas.length, 1);
});

test("si se acaban los intentos lanza el último error", async () => {
  const cliente = clienteQueFalla(errorHttp(500), errorHttp(500), errorHttp(503), { mensajes: [] });

  await assert.rejects(enviarConReintento(cliente, { id: "a", desde: 0, texto: "x" }, { intentos: 3, esperar: sinEspera }), (error) => error.status === 503);
  assert.equal(cliente.llamadas.length, 3);
});

test("entre un intento y otro espera antes de reintentar", async () => {
  const cliente = clienteQueFalla(errorHttp(500), { mensajes: [] });
  const esperas = [];

  await enviarConReintento(cliente, { id: "a", desde: 0, texto: "x" }, { esperar: async (ms) => esperas.push(ms) });

  assert.equal(esperas.length, 1);
  assert.ok(esperas[0] > 0);
});

// --- juntarMensajes ---

test("juntarMensajes no repite por id y ordena por id numérico", () => {
  const actuales = [mensaje(2), mensaje(10)];

  const juntos = juntarMensajes(actuales, [mensaje(9), mensaje(10, { texto: "repetido" }), mensaje(3)]);

  assert.deepEqual(juntos.map((m) => m.id), ["2", "3", "9", "10"]);
  assert.equal(juntos.find((m) => m.id === "10").texto, "m10");
});

test("juntarMensajes no muta ninguna de las dos listas", () => {
  const actuales = Object.freeze([Object.freeze(mensaje(1))]);
  const nuevos = Object.freeze([Object.freeze(mensaje(2))]);

  const juntos = juntarMensajes(actuales, nuevos);

  assert.notEqual(juntos, actuales);
  assert.equal(actuales.length, 1);
  assert.equal(nuevos.length, 1);
});

test("la respuesta vacía de una ráfaga no cambia nada y la lectura siguiente trae la respuesta de José", () => {
  const delCliente = mensaje(20, { direccion: "entrante", autor: "cliente", texto: "hola" });
  const conElEnviado = juntarMensajes([mensaje(19)], [delCliente]);

  const trasRespuestaVacia = juntarMensajes(conElEnviado, []);
  assert.deepEqual(trasRespuestaVacia, conElEnviado);

  const trasLaLectura = juntarMensajes(trasRespuestaVacia, [delCliente, mensaje(21, { texto: "¡Hola!" })]);
  assert.deepEqual(trasLaLectura.map((m) => m.id), ["19", "20", "21"]);
});

// --- crearLector ---

function armarLector(estado = "visible") {
  const documento = documentoFalso(estado);
  const reloj = relojFalso();
  const lecturas = [];
  const recibidos = [];
  const lector = crearLector({
    leer: async () => {
      lecturas.push(1);
      return { mensajes: [mensaje(lecturas.length)], hayMas: false };
    },
    alLeer: (lectura) => recibidos.push(lectura),
    documento,
    reloj,
  });
  return { documento, reloj, lecturas, recibidos, lector };
}

test("el lector lee cada 4 segundos con la pestaña a la vista", async () => {
  const { reloj, lecturas, recibidos, lector } = armarLector("visible");

  lector.iniciar();
  assert.equal(reloj.pendientes.length, 1);
  assert.equal(reloj.pendientes[0].ms, 4000);

  reloj.disparar();
  await vaciarMicrotareas();
  assert.equal(lecturas.length, 1);
  assert.equal(recibidos.length, 1);

  assert.equal(reloj.pendientes[0].ms, 4000, "agenda la lectura siguiente");
  reloj.disparar();
  await vaciarMicrotareas();
  assert.equal(lecturas.length, 2);
  lector.detener();
});

test("el lector se frena con la pestaña oculta y lee enseguida al volver", async () => {
  const { documento, reloj, lecturas, lector } = armarLector("hidden");

  lector.iniciar();
  reloj.disparar();
  await vaciarMicrotareas();
  assert.equal(lecturas.length, 0, "oculta: no lee");

  documento.cambiarA("visible");
  await vaciarMicrotareas();
  assert.equal(lecturas.length, 1, "al volver a visible lee sin esperar los 4 s");

  documento.cambiarA("hidden");
  reloj.disparar();
  await vaciarMicrotareas();
  assert.equal(lecturas.length, 1, "vuelve a frenarse");
  lector.detener();
});

test("el lector no superpone lecturas", async () => {
  const documento = documentoFalso("visible");
  const reloj = relojFalso();
  let terminar;
  let llamadas = 0;
  const lector = crearLector({
    leer: () => {
      llamadas += 1;
      return new Promise((resolver) => (terminar = resolver));
    },
    alLeer: () => {},
    documento,
    reloj,
  });

  lector.iniciar();
  const primera = lector.leerAhora();
  const segunda = lector.leerAhora();
  reloj.disparar();
  await vaciarMicrotareas();
  assert.equal(llamadas, 1, "mientras una lectura sigue en curso no arranca otra");

  terminar({ mensajes: [], hayMas: false });
  await Promise.all([primera, segunda]);
  lector.detener();
});

test("detener corta el reloj y deja de oír la visibilidad", async () => {
  const { documento, reloj, lecturas, lector } = armarLector("visible");

  lector.iniciar();
  assert.equal(documento.oyentes, 1);
  lector.detener();

  assert.equal(reloj.pendientes.length, 0);
  assert.equal(documento.oyentes, 0);
  reloj.disparar();
  documento.cambiarA("hidden");
  documento.cambiarA("visible");
  await vaciarMicrotareas();
  assert.equal(lecturas.length, 0);
});

test("leerAhora lee y entrega la lectura aunque el reloj no haya disparado", async () => {
  const { lecturas, recibidos, lector } = armarLector("visible");

  await lector.leerAhora();

  assert.equal(lecturas.length, 1);
  assert.equal(recibidos.length, 1);
  lector.detener();
});

test("si la lectura falla el lector sigue vivo y vuelve a intentar", async () => {
  const documento = documentoFalso("visible");
  const reloj = relojFalso();
  let intentos = 0;
  const lector = crearLector({
    leer: async () => {
      intentos += 1;
      if (intentos === 1) throw new TypeError("fetch failed");
      return { mensajes: [], hayMas: false };
    },
    alLeer: () => {},
    alFallar: () => {},
    documento,
    reloj,
  });

  lector.iniciar();
  reloj.disparar();
  await vaciarMicrotareas();
  reloj.disparar();
  await vaciarMicrotareas();

  assert.equal(intentos, 2);
  lector.detener();
});

// --- fotosDeLaBurbuja ---

test("fotosDeLaBurbuja descarta las URLs que no son del Blob público", () => {
  const resultado = fotosDeLaBurbuja(
    {
      ref: "13",
      ficha: "https://malo.com/phishing",
      urls: [
        `${BLOB}/autos/13/a.jpg`,
        "https://malo.com/b.jpg",
        "http://abc.public.blob.vercel-storage.com/c.jpg",
        "https://abc.public.blob.vercel-storage.com.malo.com/d.jpg",
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        `${BLOB}/autos/13/e.jpg`,
      ],
    },
    { blobPublico: BLOB }
  );

  assert.deepEqual(resultado.urls, [`${BLOB}/autos/13/a.jpg`, `${BLOB}/autos/13/e.jpg`]);
});

test("fotosDeLaBurbuja arma la ficha con la ref y no usa la que manda el backend", () => {
  const resultado = fotosDeLaBurbuja({ ref: "13", ficha: "https://malo.com/x", urls: [`${BLOB}/a.jpg`] }, { blobPublico: BLOB });

  assert.equal(resultado.ref, "13");
  assert.equal(resultado.ficha, "/catalogo/13");
});

test("fotosDeLaBurbuja rechaza una ref con caracteres raros", () => {
  for (const ref of ["../admin", "13<script>", "13?x=1", "a".repeat(21), "", null]) {
    const resultado = fotosDeLaBurbuja({ ref, ficha: "/x", urls: [`${BLOB}/a.jpg`] }, { blobPublico: BLOB });
    assert.equal(resultado?.ref ?? null, null, `ref ${JSON.stringify(ref)}`);
    assert.equal(resultado?.ficha ?? null, null, `ficha con ref ${JSON.stringify(ref)}`);
  }
});

test("fotosDeLaBurbuja muestra las primeras 4 y avisa que hay más", () => {
  const urls = Array.from({ length: 6 }, (_, i) => `${BLOB}/f${i}.jpg`);

  const muchas = fotosDeLaBurbuja({ ref: "7", ficha: "/x", urls }, { blobPublico: BLOB });
  assert.deepEqual(muchas.urls, urls.slice(0, 4));
  assert.equal(muchas.hayMas, true);

  const justas = fotosDeLaBurbuja({ ref: "7", ficha: "/x", urls: urls.slice(0, 4) }, { blobPublico: BLOB });
  assert.equal(justas.urls.length, 4);
  assert.equal(justas.hayMas, false);
});

test("fotosDeLaBurbuja sin fotos devuelve null", () => {
  assert.equal(fotosDeLaBurbuja(null, { blobPublico: BLOB }), null);
});

test("fotosDeLaBurbuja en desarrollo acepta el Blob simulado del backend que se le indica", () => {
  const simulado = "http://localhost:4000/api/dev/blob-simulado/";
  const resultado = fotosDeLaBurbuja(
    { ref: "13", ficha: "/x", urls: [`${simulado}autos/13/a.jpg`, "http://localhost:9999/otra.jpg"] },
    { blobPublico: simulado }
  );

  assert.deepEqual(resultado.urls, [`${simulado}autos/13/a.jpg`]);
});

// --- archivoAEnvio ---

const archivoFalso = ({ type, bytes }) => ({ type, size: bytes.length, arrayBuffer: async () => Uint8Array.from(bytes).buffer });
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];
const CINCO_MB = 5 * 1024 * 1024;

test("archivoAEnvio devuelve el tipo y el base64 sin el prefijo data:", async () => {
  const bytes = [0xff, 0xd8, 0xff, 0xe0, 0x00];

  const envio = await archivoAEnvio(archivoFalso({ type: "image/jpeg", bytes }), { tipos: TIPOS_FOTO, maxBytes: CINCO_MB });

  assert.deepEqual(envio, { media_type: "image/jpeg", data: Buffer.from(bytes).toString("base64") });
  assert.ok(!envio.data.startsWith("data:"));
});

test("archivoAEnvio rechaza un tipo que no va con un error claro", async () => {
  await assert.rejects(
    archivoAEnvio(archivoFalso({ type: "application/pdf", bytes: [1, 2, 3] }), { tipos: TIPOS_FOTO, maxBytes: CINCO_MB }),
    (error) => error instanceof Error && error.message.length > 10 && /tipo|formato|JPG|PNG|WEBP/i.test(error.message)
  );
});

test("archivoAEnvio rechaza un archivo de más de 5 MB con un error claro", async () => {
  const grande = { type: "image/png", size: CINCO_MB + 1, arrayBuffer: async () => new ArrayBuffer(0) };

  await assert.rejects(archivoAEnvio(grande, { tipos: TIPOS_FOTO, maxBytes: CINCO_MB }), (error) => error instanceof Error && /5 ?MB|tamaño|pesa/i.test(error.message));
});

test("archivoAEnvio acepta justo el tope", async () => {
  const justo = { type: "image/webp", size: CINCO_MB, arrayBuffer: async () => new ArrayBuffer(4) };

  const envio = await archivoAEnvio(justo, { tipos: TIPOS_FOTO, maxBytes: CINCO_MB });

  assert.equal(envio.media_type, "image/webp");
});

// --- horaCorta ---

test("horaCorta da HH:mm en hora de Argentina", () => {
  assert.equal(horaCorta("2026-12-07T17:05:00Z"), "14:05");
  assert.equal(horaCorta("2026-12-07T02:50:00Z"), "23:50");
  assert.equal(horaCorta("2026-12-07T03:00:00Z"), "00:00");
});

// --- Burbujas provisorias: se quitan por idEnvio, nunca por texto ---

const local = (id, estado = "enviado", texto = "hola") => ({ id, estado, desde: 0, mensaje: { id, texto } });
const delServidor = (id, idEnvio, texto) => ({ id, autor: "cliente", texto, ...(idEnvio ? { idEnvio } : {}) });

test("Un mensaje largo no se ve dos veces", () => {
  const largo = "a".repeat(2000);
  const locales = [local("uuid-1", "enviado", largo)];
  const guardado = [delServidor("10", "uuid-1", largo.slice(0, 1500))];
  assert.deepEqual(sinReflejados(locales, guardado), []);
  assert.deepEqual(sinReflejados(locales, [...guardado, delServidor("11", null, "otro")]), []);
});

test("Reintento con el mismo id", () => {
  const locales = [local("uuid-1", "enviando")];
  assert.equal(sinReflejados(locales, []).length, 1);
  // el backend lo había guardado: la lectura lo trae una sola vez y la burbuja se va aunque siga "enviando"
  assert.deepEqual(sinReflejados(locales, [delServidor("10", "uuid-1", "hola")]), []);
});

test("Mensaje juntado con otro", () => {
  const locales = [local("uuid-1", "enviado", "hola"), local("uuid-2", "enviado", "¿tienen la Hilux?")];
  const respuesta = [delServidor("10", "uuid-1", "hola"), delServidor("11", "uuid-2", "¿tienen la Hilux?")];
  assert.deepEqual(sinReflejados(locales, respuesta), []);
  // solo llegó el primero: el segundo sigue como provisorio
  assert.deepEqual(sinReflejados(locales, [respuesta[0]]).map((l) => l.id), ["uuid-2"]);
});

test("otro mensaje con el mismo texto no quita la burbuja", () => {
  assert.equal(sinReflejados([local("uuid-1")], [delServidor("10", "uuid-9", "hola"), delServidor("11", null, "hola")]).length, 1);
});
