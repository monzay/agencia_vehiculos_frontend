// Apoyo de e2e/configuracion-indice.spec.mjs: la API de Configuración simulada, con estado.
// Los datos viven en `datos` (el test los cambia para armar cada caso) y cada escritura queda en `envios`.
// Nada llega al backend ni a la base.

import { entrarAlPanel, irASeccion, sobre } from "./modales-apoyo.mjs";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
};

const dia = (numero, abierto, apertura, cierre, apertura2 = null, cierre2 = null) => ({
  dia: numero,
  abierto,
  apertura: abierto ? apertura : null,
  cierre: abierto ? cierre : null,
  apertura_2: apertura2,
  cierre_2: cierre2,
});

export const ASESOR = {
  id: 12, nombre: "Asesor Simulado", slug: "asesor-simulado", telefono: "3884000333", telegramId: "", email: "asesor@e2e.test",
  activo: true, recibeConsultas: true, leadsActivos: 0, usuarioId: 5, tieneCuenta: true, cuentaActiva: true, esAdmin: false,
  creado: "2026-12-10T15:00:00.000Z", actualizado: "2026-12-10T15:00:00.000Z",
};

export const UBICACION = {
  nombre: "Ortega Automotores",
  direccion: "Calle 293 esq. 290, San Salvador de Jujuy",
  mapsUrl: "https://maps.app.goo.gl/e2e",
  latitud: -24.2153,
  longitud: -65.277,
  tieneCoordenadas: true,
};

export const HORARIOS = [
  dia(1, true, "09:00", "13:00", "17:00", "21:00"),
  dia(2, true, "09:00", "13:00", "17:00", "21:00"),
  dia(3, true, "09:00", "13:00", "17:00", "21:00"),
  dia(4, true, "09:00", "13:00", "17:00", "21:00"),
  dia(5, true, "09:00", "13:00", "17:00", "21:00"),
  dia(6, true, "09:00", "13:00"),
  dia(0, false),
];

const CONDICIONES = {
  trabajaBancos: false, bancos: [], trabajaFinancieras: null, financieras: [], tiposCuota: null,
  garantia: true, garantiaDetalle: "3 meses de motor y caja", recibeUsados: false, usadosDetalle: null,
  aceptaTarjetas: false, tarjetas: [], aceptaCheques: false, cheques: [],
  aceptaEfectivo: true, aceptaTransferencia: true, aceptaDolares: null,
};

const datosIniciales = () => ({
  ubicacion: { ...UBICACION },
  horarios: HORARIOS.map((d) => ({ ...d })),
  condiciones: { ...CONDICIONES },
  privacidad: { version: 3, publicado: "2026-12-01T12:00:00.000Z", texto: "Política de privacidad de la agencia de prueba." },
  chatWeb: { chatWebActivo: false, tunelDisponible: true, whatsappSoloBot: false, chatWebDesde: null },
  config: { reparticion_equitativa: true },
  asesores: [{ ...ASESOR }],
  condicionesFalla: false, // mientras sea true, GET /api/condiciones-venta responde 500
  condicionesEspera: null, // una promesa: el GET de condiciones no responde hasta que se resuelva
  horariosEspera: null, // ídem para el GET de horarios
  fallaAlGuardar: [], // claves de lo que falla al guardar: "ubicacion", "horarios", "condiciones"
});

const falla = (status, mensaje) => ({ status, cuerpo: { ok: false, error: mensaje } });
const exito = (data) => ({ status: 200, cuerpo: sobre(data) });

// Cada ruta: "METODO /camino" → (pedido) => { status, cuerpo }. `pedido.cuerpo` es el JSON enviado.
function rutasSimuladas(datos) {
  const guardando = (clave, aplicar) => (pedido) => {
    if (datos.fallaAlGuardar.includes(clave)) return falla(500, "No se pudo guardar (simulado).");
    return exito(aplicar(pedido.cuerpo));
  };
  return {
    "GET /api/ubicacion": () => exito(datos.ubicacion),
    "PUT /api/ubicacion": guardando("ubicacion", (cuerpo) => (datos.ubicacion = { ...datos.ubicacion, ...cuerpo })),
    "GET /api/horarios": async () => {
      await datos.horariosEspera;
      return exito(datos.horarios);
    },
    "PUT /api/horarios": guardando("horarios", (cuerpo) => (datos.horarios = cuerpo.dias)),
    "GET /api/condiciones-venta": async () => {
      await datos.condicionesEspera;
      return datos.condicionesFalla ? falla(500, "Falla simulada de las condiciones.") : exito(datos.condiciones);
    },
    "PUT /api/condiciones-venta": guardando("condiciones", (cuerpo) => (datos.condiciones = cuerpo)),
    "GET /api/privacidad": () => exito(datos.privacidad),
    "GET /api/chat-web/config": () => exito(datos.chatWeb),
    "GET /api/config": () => exito(datos.config),
    "GET /api/asesores": () => exito(datos.asesores),
    // Como el servidor real, guarda el email en minúsculas.
    "PATCH /api/auth/me": ({ cuerpo }) => exito({ id: 1, rol: "admin", nombre: cuerpo.nombre, email: cuerpo.email.toLowerCase() }),
    "PATCH /api/asesores/12": (pedido) => {
      datos.asesores = datos.asesores.map((a) => ({ ...a, ...pedido.cuerpo }));
      return exito(datos.asesores[0]);
    },
  };
}

// Simula toda la API del panel con la sesión del admin. Devuelve los datos (mutables) y las escrituras recibidas.
export async function prepararConfiguracion(page) {
  await entrarAlPanel(page);
  const datos = datosIniciales();
  const envios = [];
  const rutas = rutasSimuladas(datos);

  await page.route("**/api/**", async (ruta) => {
    const pedido = ruta.request();
    const metodo = pedido.method();
    const manejador = rutas[`${metodo} ${new URL(pedido.url()).pathname}`];
    if (!manejador) return ruta.fallback();
    const cuerpo = metodo === "GET" ? undefined : pedido.postDataJSON();
    if (metodo !== "GET") envios.push({ metodo, ruta: new URL(pedido.url()).pathname, cuerpo });
    const { status, cuerpo: respuesta } = await manejador({ cuerpo });
    return ruta.fulfill({ status, json: respuesta, headers: CORS });
  });

  return { datos, envios };
}

export async function abrirConfiguracion(page) {
  await irASeccion(page, "Configuración");
}

// Una pregunta de opciones: un grupo de radios con la pregunta como nombre.
export const grupoDeOpciones = (region, pregunta) => region.getByRole("radiogroup", { name: pregunta });
export const opcionDe = (region, pregunta, opcion) => grupoDeOpciones(region, pregunta).getByRole("radio", { name: opcion, exact: true });
export const elegirOpcion = (region, pregunta, opcion) => opcionDe(region, pregunta, opcion).click();
