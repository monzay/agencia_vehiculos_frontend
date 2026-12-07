import http from "node:http";

// Doble local de la API de Anthropic para el E2E del chat web: el backend arranca con
// ANTHROPIC_BASE_URL=http://127.0.0.1:<puerto> y nunca sale a internet.

const RESPUESTA_CUOTAS = "Tenemos planes en 12, 18 y 24 cuotas 🙂 ¿Qué anticipo tenés pensado?";
const RESPUESTA_GENERAL = "¡Gracias! Ya lo vemos 🙂";
const USO_EN_CERO = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

function textoDe(contenido) {
  if (typeof contenido === "string") return contenido;
  if (!Array.isArray(contenido)) return "";
  return contenido.map((bloque) => (bloque?.type === "text" ? bloque.text : "")).join(" ");
}

function ultimoTextoDelUsuario(cuerpo) {
  const mensajes = Array.isArray(cuerpo?.messages) ? cuerpo.messages : [];
  for (let i = mensajes.length - 1; i >= 0; i -= 1) {
    if (mensajes[i]?.role === "user") return textoDe(mensajes[i].content);
  }
  return "";
}

function leerCuerpo(req) {
  return new Promise((resolver, rechazar) => {
    const trozos = [];
    req.on("data", (trozo) => trozos.push(trozo));
    req.on("end", () => {
      const crudo = Buffer.concat(trozos).toString("utf8");
      try {
        resolver(crudo ? JSON.parse(crudo) : null);
      } catch {
        resolver({ sinInterpretar: crudo });
      }
    });
    req.on("error", rechazar);
  });
}

function responder(res, estado, cuerpo) {
  res.writeHead(estado, { "content-type": "application/json" });
  res.end(JSON.stringify(cuerpo));
}

/**
 * @param {{ puerto?: number }} [opciones]
 * @returns {Promise<{ pedidos: Array<{ metodo: string, ruta: string, cuerpo: unknown }>, cerrar: () => Promise<void> }>}
 */
export async function levantarAnthropicFalso({ puerto = 4599 } = {}) {
  const pedidos = [];
  let contador = 0;

  const servidor = http.createServer(async (req, res) => {
    const ruta = new URL(req.url, "http://127.0.0.1").pathname;
    const cuerpo = await leerCuerpo(req);
    pedidos.push({ metodo: req.method, ruta, cuerpo });

    if (req.method === "POST" && ruta === "/v1/messages/count_tokens") {
      return responder(res, 200, { input_tokens: 100 });
    }
    if (req.method === "POST" && ruta === "/v1/messages") {
      contador += 1;
      const texto = /cuotas/i.test(ultimoTextoDelUsuario(cuerpo)) ? RESPUESTA_CUOTAS : RESPUESTA_GENERAL;
      return responder(res, 200, {
        id: `msg_falso_${contador}`,
        type: "message",
        role: "assistant",
        model: cuerpo?.model ?? "claude-falso",
        content: [{ type: "text", text: texto }],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: USO_EN_CERO,
      });
    }
    return responder(res, 404, {
      type: "error",
      error: { type: "not_found_error", message: `Anthropic falso del E2E: no conoce ${req.method} ${ruta}` },
    });
  });

  await new Promise((resolver, rechazar) => {
    servidor.once("error", rechazar);
    servidor.listen(puerto, "127.0.0.1", resolver);
  });

  return {
    pedidos,
    cerrar: () =>
      new Promise((resolver) => {
        servidor.close(() => resolver());
        servidor.closeAllConnections?.();
      }),
  };
}
