"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, Send, Bot, User, Headset, RotateCcw, MessageCircle, Globe } from "lucide-react";
import { obtenerConsulta, devolverABot } from "@/lib/api";
import { enviarMensajePorCanal, obtenerConfigChatWeb } from "@/lib/api-chat-web";
import { avisoTrasEnvio, etiquetaDelMensaje, opcionesDeCanal, partesDeLaEtiqueta, siguienteCanal } from "@/lib/panel-chat-web";
import { CanalEnLaCaja, SelectorCanal } from "./chat-canal";
import { FichaConsulta } from "./ficha-consulta";
import { MiniaturaUsado } from "./miniatura-usado";
import { quienAtiende } from "@/lib/consultas-celular";
import { Boton } from "../ui/boton";
import { fotosDelUsado } from "@/lib/fotos-usado";
import { BARRA_DISCRETA } from "@/lib/barra-discreta";

// Cada cuánto se repregunta el chat mientras está abierto, para ver llegar al cliente en vivo.
const POLL_MS = 4000;
const MAX_TEXTO = 4096;

// Estilo de la burbuja según quién escribió (WhatsApp oscuro): el cliente a la izquierda; el bot y el
// asesor a la derecha (los dos "nuestros"), el asesor con una franja a la izquierda y su ícono.
const AUTOR = {
  cliente: { derecha: false, clase: "bg-[#202c33]", etiqueta: "text-[#8696a0]" },
  bot: { derecha: true, clase: "bg-[#005c4b]", etiqueta: "text-emerald-100/70" },
  humano: { derecha: true, clase: "bg-[#025144] border-l-4 border-emerald-300/70", etiqueta: "text-emerald-100/70" },
};

// Quién lo mandó (color e ícono propios; todos con contraste AA sobre su burbuja) y por dónde llegó (pastilla).
// La pastilla va sobre un fondo oscuro porque un tinte del color del canal no llega a AA sobre las burbujas verdes.
const QUIEN = {
  cliente: { icono: User, color: "text-[#c4a5ff]" },
  jose: { icono: Bot, color: "text-[#7fd4ff]" },
  asesor: { icono: Headset, color: "text-[#ffb02e]" },
};
const POR_DONDE = {
  whatsapp: { icono: MessageCircle, clase: "border-[#25d366]/40 bg-[#0b141a]/70 text-[#25d366]" },
  web: { icono: Globe, clase: "border-sky-400/40 bg-[#0b141a]/70 text-sky-300" },
};

function EtiquetaDelMensaje({ m }) {
  const { autor, nombreAutor, nombre, canal, nombreCanal } = partesDeLaEtiqueta(m);
  const quien = QUIEN[autor];
  const porDonde = POR_DONDE[canal];
  const IconoQuien = quien.icono;
  const IconoCanal = porDonde.icono;
  return (
    <>
      <span className="sr-only">{etiquetaDelMensaje(m)}</span>
      <span aria-hidden="true" className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={`flex items-center gap-1.5 text-[13px] font-bold ${quien.color}`}>
          <IconoQuien className="h-3.5 w-3.5" />
          {nombre ? `${nombreAutor} · ${nombre}` : nombreAutor}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${porDonde.clase}`}>
          <IconoCanal className="h-3 w-3" />
          {nombreCanal}
        </span>
      </span>
    </>
  );
}

// Consultas de pantalla: en el servidor y en la hidratación valen false (arranca plegado y sin columna).
const CONSULTA_ANCHA = "(min-width: 768px)";
const CONSULTA_MUY_ANCHA = "(min-width: 1280px)";
function suscribirA(consulta) {
  return (cb) => {
    const mq = window.matchMedia(consulta);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  };
}
const suscribirAncho = suscribirA(CONSULTA_ANCHA);
const esAncha = () => window.matchMedia(CONSULTA_ANCHA).matches;
const suscribirMuyAncho = suscribirA(CONSULTA_MUY_ANCHA);
const esMuyAncha = () => window.matchMedia(CONSULTA_MUY_ANCHA).matches;
const esAnchaServidor = () => false;

// "Datos de la consulta": plegado en el celular, abierto en md+. El usuario lo puede tocar igual.
function DatosPlegables({ children, titulo }) {
  const ancha = useSyncExternalStore(suscribirAncho, esAncha, esAnchaServidor);
  return (
    <details
      key={ancha ? "ancha" : "angosta"}
      open={ancha}
      className="shrink-0 border-b border-border bg-card/50"
    >
      <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {titulo}
      </summary>
      {children}
    </details>
  );
}

// "Datos de la consulta" en una columna a la derecha de la charla (xl+), siempre a la vista.
function PanelDatos({ respuestas, fotosUsado }) {
  const vacio = respuestas.length === 0 && fotosUsado.length === 0;
  return (
    <aside aria-label="Datos de la consulta" className="flex w-80 shrink-0 flex-col border-l border-border bg-card/50">
      <h3 className="shrink-0 border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
        Datos de la consulta ({respuestas.length})
      </h3>
      <div className={`min-h-0 flex-1 overflow-y-auto px-4 py-3 ${BARRA_DISCRETA}`}>
        {vacio ? (
          <p className="text-sm text-muted-foreground">Todavía no hay datos de esta consulta</p>
        ) : (
          <dl className="flex flex-col gap-3">
            {respuestas.map((r, i) => (
              <div key={i}>
                <dt className="text-xs text-muted-foreground">{r.pregunta}</dt>
                <dd className="text-sm font-medium text-foreground break-words">{r.respuesta}</dd>
              </div>
            ))}
            {fotosUsado.length > 0 && (
              <div>
                <dt className="text-xs text-muted-foreground">Fotos del usado ({fotosUsado.length})</dt>
                <dd className="mt-1 flex flex-wrap gap-2">
                  {fotosUsado.map((url, i) => (
                    <MiniaturaUsado key={url} url={url} n={i + 1} />
                  ))}
                </dd>
              </div>
            )}
          </dl>
        )}
      </div>
    </aside>
  );
}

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
  return (
    <div className={`flex ${info.derecha ? "justify-end" : "justify-start"}`}>
      <div className={`relative max-w-[85%] rounded-lg px-2.5 py-1.5 text-[#e9edef] shadow-sm md:max-w-[70%] ${info.clase}`}>
        <EtiquetaDelMensaje m={m} />
        <p className="text-sm whitespace-pre-wrap break-words">{m.mensaje}</p>
        <span className={`mt-0.5 block text-right text-[10px] ${info.etiqueta}`}>{hora(m.fecha)}</span>
      </div>
    </div>
  );
}

// Chat completo de una consulta + panel para intervenir: responder desde acá pausa el bot
// (toma la conversación); "Devolver al bot" lo reactiva. Se refresca solo por polling.
// En el celular, `fichaAbierta` muestra la ficha a pantalla completa: `heroeFicha` y `filasEstado` los arma Consultas
// (tiene la consulta y sus acciones) y acá se les suma lo que trae el detalle de la charla.
export function ChatConsulta({ sesionId, rol, fichaAbierta = false, onCerrarFicha, heroeFicha, filasEstado }) {
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [accionError, setAccionError] = useState(null);
  // El canal en uso, lo que eligió el asesor, el aviso de un cambio que no hizo él y las opciones de la vez anterior.
  const [canalDeLaCaja, setCanalDeLaCaja] = useState({ canal: null, elegido: null, aviso: null, antes: null, clave: null });
  const [advertencia, setAdvertencia] = useState(null);
  // El interruptor de los asesores se lee con cada actualización: "cargando" | "lista" | "error".
  const [configuracion, setConfiguracion] = useState({ estado: "cargando", whatsappSoloBot: false, tunelDisponible: false });
  const columnaDatos = useSyncExternalStore(suscribirMuyAncho, esMuyAncha, esAnchaServidor);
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
        ? { estado: "lista", whatsappSoloBot: config.value.whatsappSoloBot, tunelDisponible: Boolean(config.value.tunelDisponible) }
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
    tunelDisponible: configuracion.tunelDisponible,
  });
  // Cuando cambian las opciones se recalcula el canal (ajuste durante el render, sin efecto).
  const clave = JSON.stringify(opciones);
  if (clave !== canalDeLaCaja.clave) {
    const siguiente = siguienteCanal({ antes: canalDeLaCaja.antes, ahora: opciones, elegido: canalDeLaCaja.elegido, enUso: canalDeLaCaja.canal });
    setCanalDeLaCaja({ ...siguiente, aviso: siguiente.aviso ?? canalDeLaCaja.aviso, antes: opciones, clave });
  }
  const { canal, aviso } = canalDeLaCaja;
  // El cambio a mano no avisa nada.
  const elegirCanal = (valor) => setCanalDeLaCaja((anterior) => ({ ...anterior, canal: valor, elegido: valor, aviso: null }));

  async function enviar(e) {
    e.preventDefault();
    const limpio = texto.trim();
    if (!limpio || enviando || !canal) return;
    setEnviando(true);
    setAccionError(null);
    setAdvertencia(null);
    try {
      const r = await enviarMensajePorCanal(sesionId, limpio, canal);
      setCanalDeLaCaja((anterior) => ({ ...anterior, aviso: avisoTrasEnvio(anterior.aviso, true) }));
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
  const atiende = quienAtiende(botPausado);

  return (
    <div className="flex h-full min-h-0">
    {/* Con la ficha abierta (diálogo modal) el resto queda inerte: el foco no puede salir de ella. */}
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col" inert={fichaAbierta}>
      {/* Lo que el bot ya averiguó (respuestas estructuradas). Con scroll propio: el chat es lo principal. */}
      {!columnaDatos && (respuestas.length > 0 || fotosUsado.length > 0) && (
        <div className="hidden md:block">
          <DatosPlegables titulo={`Datos de la consulta (${respuestas.length})`}>
            <div className={`max-h-36 overflow-y-auto px-3 pb-3 flex flex-col gap-1.5 ${BARRA_DISCRETA}`}>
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
          </DatosPlegables>
        </div>
      )}

      {/* Hilo del chat, con el fondo de WhatsApp */}
      <div
        className={`relative min-h-0 flex-1 overflow-y-auto flex flex-col gap-1.5 bg-[#0b141a] bg-[url(/chat/fondo.svg)] px-3 py-3 md:px-[6%] ${BARRA_DISCRETA}`}
      >
        {chat.length === 0 ? (
          <p className="text-sm text-[#8696a0] text-center py-6">Sin mensajes en esta conversación.</p>
        ) : (
          chat.map((m) => <Burbuja key={m.id} m={m} />)
        )}
        <div ref={finRef} />
      </div>

      {/* Barra de abajo: quién maneja la charla, canal, avisos y el campo para responder.
          En el celular: una línea fina, y el canal pasa a ser un botón dentro de la caja de texto. */}
      <div className="relative shrink-0 bg-[#0b141a] px-3 py-1.5 md:space-y-2 md:border-t md:border-border md:bg-card md:py-2">
        <div className="flex flex-wrap items-center justify-center gap-2 md:justify-between">
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${botPausado ? "text-emerald-600" : "text-muted-foreground"}`}>
            {botPausado ? <Headset className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
            {atiende.linea}
            {botPausado && <span className="hidden md:inline"> (el bot está en pausa)</span>}
          </span>
          {botPausado && (
            <Boton variante="secundario" tamano="sm" className="max-md:min-h-10" onClick={devolver}>
              <RotateCcw className="w-3.5 h-3.5" /> Devolver al bot
            </Boton>
          )}
        </div>

        <div className="hidden md:block">
          <SelectorCanal canal={canal} onCanal={elegirCanal} opciones={opciones} />
        </div>

        {/* Regiones siempre montadas: los lectores de pantalla anuncian el texto cuando cambia */}
        <div role="status">
          {advertencia && (
            <p className="mb-1.5 text-xs text-amber-600 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 md:mb-0">{advertencia}</p>
          )}
        </div>
        <div role="status">{aviso && <p className="mb-1.5 text-xs text-muted-foreground md:mb-0">{aviso}</p>}</div>

        {/* La web no depende de la ventana de 24 h; solo WhatsApp la necesita (y eso ya lo marca el selector) */}
        <form onSubmit={enviar} className="mt-1 flex items-end gap-2 md:mt-0">
          <div className="flex min-w-0 flex-1 items-end gap-1 rounded-3xl bg-[#1f2c34] pl-1 focus-within:ring-2 focus-within:ring-emerald-500/40 md:contents">
            <CanalEnLaCaja canal={canal} onCanal={elegirCanal} opciones={opciones} />
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviar(e);
                }
              }}
              rows={1}
              maxLength={MAX_TEXTO}
              ref={textareaRef}
              readOnly={enviando}
              title="Enter envía, Shift+Enter nueva línea"
              placeholder="Escribí tu respuesta…"
              className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-3xl bg-transparent px-2 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none md:border md:border-border md:bg-secondary md:px-4 md:focus:ring-2 md:focus:ring-emerald-500/40"
            />
          </div>
          <button
            type="submit"
            aria-label="Enviar"
            disabled={!texto.trim() || enviando || !canal}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-white transition-opacity hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300"
          >
            {enviando ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </form>
        {accionError && <p role="alert" className="mt-1 text-xs text-destructive md:mt-0">{accionError}</p>}
      </div>
    </div>
    {columnaDatos && <PanelDatos respuestas={respuestas} fotosUsado={fotosUsado} />}
    {fichaAbierta && (
      <FichaConsulta
        heroe={heroeFicha}
        filasEstado={filasEstado}
        botPausado={botPausado}
        respuestas={respuestas}
        fotosUsado={fotosUsado}
        onCerrar={onCerrarFicha}
      />
    )}
    </div>
  );
}
