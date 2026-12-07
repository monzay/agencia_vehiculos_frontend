"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send, Bot, User, Headset, RotateCcw, Unplug } from "lucide-react";
import { obtenerConsulta, devolverABot } from "@/lib/api";
import { enviarMensajePorCanal, cortarChatWeb, obtenerConfigChatWeb } from "@/lib/api-chat-web";
import { etiquetaDelMensaje, opcionesDeCanal } from "@/lib/panel-chat-web";
import { SelectorCanal } from "./chat-canal";
import { Boton } from "../ui/boton";
import { fotosDelUsado } from "@/lib/fotos-usado";

// Miniatura de una foto del usado; al tocarla se abre en grande en otra pestaña.
// Si la URL firmada venció (o no carga) se muestra un recuadro neutro del mismo tamaño.
function MiniaturaUsado({ url, n }) {
  const [fallo, setFallo] = useState(false);
  if (fallo) {
    return (
      <span className="flex h-16 w-16 items-center justify-center rounded-md border border-border bg-secondary/40 text-[10px] text-muted-foreground text-center">
        Foto {n} no disponible
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" title={`Ver la foto del usado ${n} en grande`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={`Foto del usado ${n}`}
        loading="lazy"
        onError={() => setFallo(true)}
        className="h-16 w-16 rounded-md border border-border object-cover"
      />
    </a>
  );
}

// Cada cuánto se repregunta el chat mientras está abierto, para ver llegar al cliente en vivo.
const POLL_MS = 4000;
const MAX_TEXTO = 4096;
const CONFIRMAR_CORTE = "¿Cortar el chat web de este cliente? El celular que lo tiene abierto deja de verlo y al escribir por WhatsApp recibe un enlace nuevo.";

// Estilo de la burbuja según quién escribió: el cliente a la izquierda; el bot y el asesor a la
// derecha (los dos "nuestros"), distinguidos por color e ícono.
const AUTOR = {
  cliente: { icono: User, derecha: false, clase: "bg-card border-border" },
  bot: { icono: Bot, derecha: true, clase: "bg-primary/10 border-primary/30" },
  humano: { icono: Headset, derecha: true, clase: "bg-emerald-500/10 border-emerald-500/30" },
};

function hora(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Burbuja({ m }) {
  const info = AUTOR[m.autor] ?? AUTOR.cliente;
  const Icono = info.icono;
  return (
    <div className={`flex ${info.derecha ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-2xl border px-3 py-2 ${info.clase}`}>
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
          <Icono className="w-3 h-3" /> {etiquetaDelMensaje(m)}
        </span>
        <p className="text-sm text-foreground whitespace-pre-wrap break-words">{m.mensaje}</p>
        <span className="block text-[10px] text-muted-foreground mt-1 text-right">{hora(m.fecha)}</span>
      </div>
    </div>
  );
}

// Chat completo de una consulta + panel para intervenir: responder desde acá pausa el bot
// (toma la conversación); "Devolver al bot" lo reactiva. Se refresca solo por polling.
export function ChatConsulta({ sesionId, rol }) {
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [accionError, setAccionError] = useState(null);
  const [canal, setCanal] = useState("web");
  const [advertencia, setAdvertencia] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [cortando, setCortando] = useState(false);
  // El interruptor de los asesores se lee con cada actualización: "cargando" | "lista" | "error".
  const [configuracion, setConfiguracion] = useState({ estado: "cargando", whatsappSoloBot: false });
  const finRef = useRef(null);
  const textareaRef = useRef(null);
  const vigente = useRef(true);

  const cargar = useCallback(async () => {
    const [detalleNuevo, config] = await Promise.allSettled([obtenerConsulta(sesionId), obtenerConfigChatWeb()]);
    if (!vigente.current) return;
    if (detalleNuevo.status === "fulfilled") {
      setDetalle(detalleNuevo.value);
      setError(null);
    } else {
      setError(detalleNuevo.reason?.message);
    }
    setConfiguracion(
      config.status === "fulfilled"
        ? { estado: "lista", whatsappSoloBot: config.value.whatsappSoloBot }
        : (anterior) => ({ ...anterior, estado: anterior.estado === "lista" ? "lista" : "error" }),
    );
  }, [sesionId]);

  useEffect(() => {
    vigente.current = true;
    cargar();
    const id = setInterval(cargar, POLL_MS);
    return () => {
      vigente.current = false;
      clearInterval(id);
    };
  }, [cargar]);

  // Baja al último mensaje cuando llegan nuevos.
  useEffect(() => {
    finRef.current?.scrollIntoView({ block: "nearest" });
  }, [detalle?.chat?.length]);

  const opciones = opcionesDeCanal({
    ventanaAbierta: Boolean(detalle?.ventanaAbierta),
    whatsappSoloBot: configuracion.whatsappSoloBot,
    rol,
    configuracion: configuracion.estado,
  });
  // Si WhatsApp se deshabilitó con la opción elegida (se cerró la ventana, se prendió el interruptor), pasa a Web y se avisa.
  if (canal === "whatsapp" && !opciones.whatsapp.habilitado) {
    setCanal("web");
    setAviso(`${opciones.whatsapp.motivo}. Se cambió a Web.`);
  }

  async function enviar(e) {
    e.preventDefault();
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    setAccionError(null);
    setAviso(null);
    setAdvertencia(null);
    try {
      const r = await enviarMensajePorCanal(sesionId, limpio, canal);
      setAdvertencia(r?.advertencia ?? null);
      setTexto("");
      await cargar();
    } catch (err) {
      setAccionError(err.message);
    } finally {
      setEnviando(false);
      textareaRef.current?.focus();
    }
  }

  async function cortar() {
    if (cortando || !window.confirm(CONFIRMAR_CORTE)) return;
    setCortando(true);
    setAccionError(null);
    try {
      await cortarChatWeb(sesionId);
      setAviso("Chat web cortado");
      await cargar();
    } catch (err) {
      setAccionError(err.message);
    } finally {
      setCortando(false);
    }
  }

  async function devolver() {
    setAccionError(null);
    try {
      await devolverABot(sesionId);
      await cargar();
    } catch (err) {
      setAccionError(err.message);
    }
  }

  if (!detalle) {
    return error ? (
      <p className="text-sm text-destructive">No se pudo cargar la conversación. ({error})</p>
    ) : (
      <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Cargando conversación…
      </p>
    );
  }

  const { chat = [], respuestas = [], botPausado } = detalle;
  const fotosUsado = fotosDelUsado(detalle);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Lo que el bot ya averiguó (respuestas estructuradas). Con scroll propio: el chat es lo principal. */}
      {(respuestas.length > 0 || fotosUsado.length > 0) && (
        <details open className="shrink-0 rounded-lg border border-border bg-card/50">
          <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Datos de la consulta ({respuestas.length})
          </summary>
          <div className="max-h-36 overflow-y-auto px-3 pb-3 flex flex-col gap-1.5">
            {respuestas.map((r, i) => (
              <p key={i} className="text-xs">
                <span className="text-muted-foreground">{r.pregunta}: </span>
                <span className="text-foreground font-medium">{r.respuesta}</span>
              </p>
            ))}
            {fotosUsado.length > 0 && (
              <div className="text-xs">
                <span className="text-muted-foreground">Fotos del usado ({fotosUsado.length}): </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {fotosUsado.map((url, i) => (
                    <MiniaturaUsado key={url} url={url} n={i + 1} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </details>
      )}

      {/* Hilo del chat */}
      <div className="min-h-0 flex-1 overflow-y-auto flex flex-col gap-2 rounded-lg border border-border bg-secondary/20 p-3">
        {chat.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">Sin mensajes en esta conversación.</p>
        ) : (
          chat.map((m) => <Burbuja key={m.id} m={m} />)
        )}
        <div ref={finRef} />
      </div>

      {/* Quién maneja la conversación + botón para devolvérsela al bot */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${botPausado ? "text-emerald-600" : "text-muted-foreground"}`}>
          {botPausado ? (
            <><Headset className="w-3.5 h-3.5" /> La estás atendiendo vos (el bot está en pausa)</>
          ) : (
            <><Bot className="w-3.5 h-3.5" /> La atiende el bot</>
          )}
        </span>
        {botPausado && (
          <Boton variante="secundario" tamano="sm" onClick={devolver}>
            <RotateCcw className="w-3.5 h-3.5" /> Devolver al bot
          </Boton>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <SelectorCanal canal={canal} onCanal={setCanal} opciones={opciones} />
        <Boton variante="secundario" tamano="sm" onClick={cortar} disabled={cortando} cargando={cortando}>
          <Unplug className="w-3.5 h-3.5" /> Cortar chat web
        </Boton>
      </div>

      {/* Regiones siempre montadas: los lectores de pantalla anuncian el texto cuando cambia */}
      <div role="status">
        {advertencia && (
          <p className="text-xs text-amber-600 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">{advertencia}</p>
        )}
      </div>
      <div role="status">{aviso && <p className="text-xs text-muted-foreground">{aviso}</p>}</div>

      {/* Composer: la web no depende de la ventana de 24 h; solo WhatsApp la necesita (y eso ya lo marca el selector) */}
      <form onSubmit={enviar} className="flex items-end gap-2">
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              enviar(e);
            }
          }}
          rows={2}
          maxLength={MAX_TEXTO}
          ref={textareaRef}
          readOnly={enviando}
          placeholder="Escribí tu respuesta… (Enter envía, Shift+Enter nueva línea)"
          className="flex-1 resize-none rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
        />
        <Boton type="submit" disabled={!texto.trim()} cargando={enviando}>
          <Send className="w-4 h-4" /> Enviar
        </Boton>
      </form>
      {accionError && <p role="alert" className="text-xs text-destructive">{accionError}</p>}
    </div>
  );
}
