"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Car, Tag, UserCheck, Loader2, CheckCircle2, Circle, BellRing, Landmark, ArrowRight, MessageCircle, ChevronLeft, ArrowLeft, RefreshCw, LogOut, Search, X,
} from "lucide-react";
import { urlWhatsAppCliente } from "@/lib/constantes";
import { fechaDeConsulta } from "@/lib/fecha-consulta";
import { horaDeLaFila, vistaMovil } from "@/lib/consultas-lista";
import { obtenerConsultas, marcarConsultaAtendida } from "@/lib/api";
import { usarListaPaginada } from "@/hooks/usar-lista-paginada";
import { combinadorClases as cn } from "@/lib/utilidades";
import { Boton, clasesBoton } from "../ui/boton";
import { Insignia } from "../ui/insignia";
import { ChatConsulta } from "./chat-consulta";
import { BARRA_DISCRETA } from "@/lib/barra-discreta";

const PAGINA = 10; // tamaño del bloque de lazy loading

// Filtros que se resuelven en el server (afectan también total y paginación).
// El valor "" significa "sin filtrar por este eje".
const FILTRO_CLASIF = [
  { valor: "", label: "Todas" },
  { valor: "CALIENTE", label: "Calientes" },
  { valor: "TIBIO", label: "Tibias" },
  { valor: "FRIO", label: "Frías" },
];

function Chips({ opciones, valor, onCambio }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Clasificación">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          onClick={() => onCambio(o.valor)}
          aria-pressed={valor === o.valor}
          className={cn(
            "rounded-full border px-3 py-1 text-sm transition-colors",
            valor === o.valor
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
              : "border-border bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const CLASIF_VARIANTE = { CALIENTE: "peligro", TIBIO: "alerta", FRIO: "info" };

// Semáforo del BCRA del cliente: SOLO INFORMATIVO para el asesor (no cambia la
// temperatura). Rojo no descarta la consulta: sugiere cómo armarle la operación.
const SEMAFORO = {
  verde: { variante: "exito", texto: "BCRA al día", sugerencia: "Financiación normal." },
  amarillo: { variante: "alerta", texto: "BCRA atraso leve", sugerencia: "Proponé más anticipo o consultá con la prendaria." },
  rojo: { variante: "peligro", texto: "BCRA con atrasos", sugerencia: "Ofrecé contado, más anticipo, garante o financiación propia. No lo descartes." },
  sin_datos: { variante: "neutral", texto: "BCRA sin historial", sugerencia: "No es mala señal: pedí recibo o garante." },
};
const SIN_VERIFICAR = { variante: "neutral", texto: "BCRA sin verificar", sugerencia: "No se pudo consultar al BCRA." };

function SemaforoCredito({ credito }) {
  if (!credito) return null;
  const info = credito.estado === "ok" ? SEMAFORO[credito.semaforo] : SIN_VERIFICAR;
  if (!info) return null;
  const consultado = new Date(credito.fecha).toLocaleDateString("es-AR");
  // Se consulta aunque la ficha no tenga DNI: el asesor verifica en persona que el nombre sea el de quien escribió.
  const aNombre = credito.nombre ? ` A nombre de ${credito.nombre}: verificá que sea quien escribió.` : "";
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Insignia variante={info.variante} title={`${info.sugerencia}${aNombre} Consultado el ${consultado}. Solo informativo.`}>
        <Landmark className="w-3 h-3" /> {info.texto}
      </Insignia>
      {credito.nombre && <span className="text-[10px] text-muted-foreground">a nombre de {credito.nombre}</span>}
    </span>
  );
}

// Qué pasó con la consulta después de Avanzar. Una seña convertida sin trámite es la
// de un auto en consignación que ya se vendió.
function estadoDeAvance({ tipo, estado }) {
  if (estado === "vendido" || (tipo === "sena" && estado === "convertida")) return { variante: "exito", texto: "Vendido" };
  if (tipo === "tramite") return { variante: "info", texto: "En trámite" };
  if (estado === "vencida") return { variante: "alerta", texto: "Seña vencida" };
  return { variante: "info", texto: "Señado" };
}

function InsigniaAvance({ avance }) {
  if (!avance) return null;
  const { variante, texto } = estadoDeAvance(avance);
  return <Insignia variante={variante}>{texto}</Insignia>;
}

// Aviso del agente con IA para el vendedor: lo derivó o acordó una visita.
function AvisoVendedor({ aviso }) {
  if (!aviso) return null;
  return (
    <span className="mt-1 inline-flex items-start gap-1.5 text-xs font-medium text-amber-600">
      <BellRing className="w-3.5 h-3.5 shrink-0 mt-px" />
      <span className="break-words">{aviso.motivo || "Requiere un vendedor"}</span>
    </span>
  );
}

function fechaHora(iso) {
  if (!iso) return "—";
  // Los timestamps se guardan en UTC y se muestran en hora de Argentina.
  return new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

function tituloConsulta(c) {
  if (c.vehiculo) return `${c.vehiculo.marca} ${c.vehiculo.modelo}${c.vehiculo.anio ? " " + c.vehiculo.anio : ""}`;
  if (c.tipoLead === "venta") return "Quiere vender su vehículo";
  return "Consulta general";
}

function datosDelCliente(c) {
  const { fecha, hora } = fechaDeConsulta(c.hora);
  return [c.nombre || "Sin nombre", c.telefonoLocal, fecha, hora].filter(Boolean).join(" · ");
}


function Avatar({ consulta, tamano }) {
  const Icono = consulta.vehiculo ? Car : Tag;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground", tamano)} aria-hidden="true">
      <Icono className="h-1/2 w-1/2" />
    </span>
  );
}

// Clasificación, BCRA, avance y asesor (o "Sin asignar"): iguales en la fila y en la cabecera de la charla.
function InsigniasConsulta({ consulta: c }) {
  return (
    <>
      {c.clasificacion && <Insignia variante={CLASIF_VARIANTE[c.clasificacion] || "neutral"}>{c.clasificacion}</Insignia>}
      <SemaforoCredito credito={c.credito} />
      <InsigniaAvance avance={c.avance} />
      {c.asesor
        ? <Insignia variante="info"><UserCheck className="w-3 h-3" /> {c.asesor}</Insignia>
        : <span className="text-xs text-muted-foreground">Sin asignar</span>}
    </>
  );
}

// Fila de la lista, estilo chat de WhatsApp. El botón abre la charla; el toggle Atendida queda
// fuera del botón (un botón no puede ir dentro de otro) y el clic en el resto de la fila también abre.
function FilaConsulta({ consulta: c, nueva, abierta, atendido, botonAtendido, onAbrir }) {
  return (
    <li
      onClick={() => onAbrir(c.sesionId)}
      className={cn("cursor-pointer border-b border-border/60 px-3 pt-3 pb-2 transition-colors hover:bg-secondary/40", abierta && "bg-secondary/70")}
    >
      <button
        type="button"
        aria-current={abierta ? "true" : undefined}
        className="flex w-full items-center gap-3 rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"
      >
        <Avatar consulta={c} tamano="size-12" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold text-foreground">{tituloConsulta(c)}</span>
            <span className="shrink-0 text-xs text-muted-foreground" title={fechaHora(c.hora)}>{horaDeLaFila(c.hora)}</span>
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className="truncate text-sm text-muted-foreground">
              {[c.nombre || "Sin nombre", c.telefonoLocal].filter(Boolean).join(" · ")}
            </span>
            {nueva && (
              <span className="shrink-0 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">Nuevo</span>
            )}
          </span>
        </span>
      </button>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-[60px]">
        <InsigniasConsulta consulta={c} />
        {botonAtendido(c)}
      </div>
      {!atendido && c.requiereVendedor && <div className="pl-[60px]"><AvisoVendedor aviso={c.requiereVendedor} /></div>}
    </li>
  );
}

// Cabecera de la charla abierta: la cuenta del cliente y todas las acciones de la consulta.
function CabeceraCharla({ consulta, whatsapp, atendido, botonAtendido, onVolver, onAvanzar, onVerAvance }) {
  const c = consulta;
  return (
    <header className="shrink-0 border-b border-border bg-card/60 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onVolver} aria-label="Volver a las consultas" className="-ml-1 rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden">
          <ChevronLeft className="h-6 w-6" />
        </button>
        {c && <Avatar consulta={c} tamano="size-10" />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-foreground">{c ? tituloConsulta(c) : "Consulta"}</h2>
          <p className="truncate text-xs text-muted-foreground">{c ? datosDelCliente(c) : "Conversación con el cliente"}</p>
        </div>
      </div>
      {c && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <InsigniasConsulta consulta={c} />
          {botonAtendido(c)}
          {whatsapp && (
            // Es un <a> y no un Boton: un <button> no puede llevar el link.
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={c.nombre ? `Abrir WhatsApp de ${c.nombre}` : "Abrir WhatsApp del cliente"}
              className={clasesBoton({ variante: "secundario", tamano: "sm", className: "gap-1.5" })}
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
            </a>
          )}
          {c.avance
            ? onVerAvance && (
                <Boton variante="secundario" tamano="sm" className="gap-1.5" onClick={() => onVerAvance(c.avance)}>
                  {c.avance.tipo === "tramite" ? "Ver trámite" : "Ver seña"} <ArrowRight className="w-3.5 h-3.5" />
                </Boton>
              )
            : onAvanzar && (
                <Boton variante="primario" tamano="sm" className="gap-1.5" onClick={() => onAvanzar(c.sesionId)}>
                  Avanzar <ArrowRight className="w-3.5 h-3.5" />
                </Boton>
              )}
          {!atendido && <AvisoVendedor aviso={c.requiereVendedor} />}
        </div>
      )}
    </header>
  );
}

const clasesIcono = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500";

// Cabecera de la columna de la lista, como la de WhatsApp Desktop: Volver, título y acciones.
function CabeceraLista({ onVolver, onActualizar, cargando, onCerrarSesion }) {
  return (
    <header className="flex h-[60px] shrink-0 items-center gap-1 border-b border-border bg-secondary/40 px-2">
      {onVolver && (
        <button type="button" onClick={onVolver} className={clasesIcono} aria-label="Volver">
          <ArrowLeft className="h-5 w-5" />
        </button>
      )}
      <h1 className="min-w-0 flex-1 truncate px-2 text-lg font-semibold tracking-tight text-foreground">Consultas</h1>
      <button type="button" onClick={onActualizar} className={clasesIcono} aria-label="Actualizar" title="Actualizar">
        <RefreshCw className={cn("h-5 w-5", cargando && "animate-spin")} />
      </button>
      <button type="button" onClick={onCerrarSesion} className={clasesIcono} aria-label="Cerrar sesión" title="Cerrar sesión">
        <LogOut className="h-5 w-5" />
      </button>
    </header>
  );
}

// Buscador de la lista, estilo "Buscar un chat" de WhatsApp.
function BuscadorDeChats({ valor, onCambio }) {
  return (
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
      <input
        type="text"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder="Buscar…"
        className="h-9 w-full rounded-full border border-border bg-secondary pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      />
      {valor && (
        <button type="button" onClick={() => onCambio("")} className="absolute right-3 text-muted-foreground hover:text-foreground" title="Limpiar búsqueda">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// `onAvanzar(sesionId)`: abre el menú de operaciones. `onVerAvance(avance)`: lleva a
// lo que nació de la consulta. Los dos llegan solo si es admin.
export function SeccionConsultas({
  busqueda, onBusqueda, onActualizar, cargando = false, onVolver, onCerrarSesion,
  nuevoDesde = null, abrirId = null, rol, onAvanzar, onVerAvance,
}) {
  // Consulta "nueva": iniciada después de la última revisión del usuario (nuevoDesde).
  const esNueva = (c) => Boolean(nuevoDesde && c.hora && new Date(c.hora) > new Date(nuevoDesde));

  const [clasif, setClasif] = useState("");

  // Datos paginados del server: la búsqueda y los filtros van a la base (toda la
  // DB por coincidencia), no filtran sólo lo ya cargado. Cambia cualquiera →
  // recarga la primera página (con debounce).
  const { items, total, hayMas, cargandoInicial, cargandoMas, error: errorLista, cargarMas } = usarListaPaginada(
    ({ offset, limite }) => obtenerConsultas({ q: busqueda, clasif, offset, limite }),
    [busqueda, clasif],
    { limite: PAGINA }
  );

  const [error, setError] = useState(null); // error de la acción "marcar atendida"
  const [consultaAbiertaId, setConsultaAbiertaId] = useState(null);
  const [atendidoOverride, setAtendidoOverride] = useState({}); // { [sesionId]: {at,por}|null }
  const [marcando, setMarcando] = useState(null);

  // Estado de atención efectivo (override optimista o lo que trajo el server).
  const getAtendido = (c) => (c.sesionId in atendidoOverride ? atendidoOverride[c.sesionId] : c.atendido);

  async function toggleAtendido(c) {
    const actual = getAtendido(c);
    setMarcando(c.sesionId);
    setError(null);
    try {
      const res = await marcarConsultaAtendida(c.sesionId, !actual);
      setAtendidoOverride((o) => ({ ...o, [c.sesionId]: res?.atendido ?? null }));
    } catch (e) {
      setError(e.message);
    } finally {
      setMarcando(null);
    }
  }

  const abrir = useCallback((sesionId) => setConsultaAbiertaId(sesionId), []);

  // Puede no estar en la lista si llegó por link y todavía no se cargó esa página.
  const consultaAbierta = items.find((c) => c.sesionId === consultaAbiertaId);

  // Link directo del aviso de Telegram (/admin/<sesionId>): abre esa consulta sola.
  useEffect(() => {
    const id = Number(abrirId);
    if (Number.isInteger(id) && id > 0) abrir(id);
  }, [abrirId, abrir]);

  // Botón "atendida" (toggle), en la fila y en la cabecera.
  const botonAtendido = (c) => {
    const at = getAtendido(c);
    return (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); toggleAtendido(c); }}
        disabled={marcando === c.sesionId}
        title={at ? `Atendida el ${fechaHora(at.at)}${at.por ? ` por ${at.por}` : ""} — clic para desmarcar` : "Clic para marcar como atendida"}
        className="disabled:opacity-60"
      >
        {marcando === c.sesionId ? (
          <Insignia variante="neutral"><Loader2 className="w-3 h-3 animate-spin" /> Guardando…</Insignia>
        ) : at ? (
          <Insignia variante="exito"><CheckCircle2 className="w-3 h-3" /> Atendida</Insignia>
        ) : (
          <Insignia variante="alerta"><Circle className="w-3 h-3" /> Pendiente</Insignia>
        )}
      </button>
    );
  };

  const charlaEnCelular = vistaMovil({ abiertaId: consultaAbiertaId }) === "charla";

  return (
    <div className="flex h-dvh min-h-0">
      {/* Izquierda: la lista (en el celular, la pantalla entera) */}
      <div className="flex min-h-0 w-full flex-col md:w-[400px] md:shrink-0 md:border-r md:border-border">
        <CabeceraLista onVolver={onVolver} onActualizar={onActualizar} cargando={cargando} onCerrarSesion={onCerrarSesion} />
        <div className="shrink-0 space-y-2 border-b border-border px-3 py-3">
          <BuscadorDeChats valor={busqueda} onCambio={onBusqueda} />
          <Chips opciones={FILTRO_CLASIF} valor={clasif} onCambio={setClasif} />
          {!cargandoInicial && (
            <p className="text-xs text-muted-foreground">
              Mostrando {items.length} de {total} {total === 1 ? "consulta" : "consultas"}
            </p>
          )}
          {(error || errorLista) && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">{error || errorLista}</div>
          )}
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto ${BARRA_DISCRETA}`}>
          {cargandoInicial ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-14 text-center text-sm text-muted-foreground">No hay consultas que coincidan.</p>
          ) : (
            <ul>
              {items.map((c) => (
                <FilaConsulta
                  key={c.sesionId}
                  consulta={c}
                  nueva={esNueva(c)}
                  abierta={consultaAbiertaId === c.sesionId}
                  atendido={getAtendido(c)}
                  botonAtendido={botonAtendido}
                  onAbrir={abrir}
                />
              ))}
            </ul>
          )}
          {/* Ver más (lazy loading; también pagina resultados de búsqueda) */}
          {hayMas && !cargandoInicial && (
            <div className="flex justify-center p-3">
              <Boton variante="secundario" onClick={cargarMas} cargando={cargandoMas}>
                {cargandoMas ? "Cargando…" : `Ver más (${total - items.length} restantes)`}
              </Boton>
            </div>
          )}
        </div>
      </div>

      {/* Derecha: la charla (en el celular, pantalla completa por encima de la lista) */}
      <section
        aria-label="Charla"
        className={cn(
          "min-w-0 flex-1 flex-col bg-background",
          charlaEnCelular ? "fixed inset-0 z-50 flex md:static md:z-auto" : "hidden md:flex"
        )}
      >
        {consultaAbiertaId ? (
          <>
            <CabeceraCharla
              consulta={consultaAbierta}
              whatsapp={urlWhatsAppCliente(consultaAbierta?.whatsapp)}
              atendido={consultaAbierta ? getAtendido(consultaAbierta) : null}
              botonAtendido={botonAtendido}
              onVolver={() => setConsultaAbiertaId(null)}
              onAvanzar={onAvanzar}
              onVerAvance={onVerAvance}
            />
            <div className="min-h-0 flex-1">
              <ChatConsulta key={consultaAbiertaId} sesionId={consultaAbiertaId} rol={rol} />
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
            <MessageCircle className="h-12 w-12" aria-hidden="true" />
            <p className="text-sm">Elegí una consulta para ver la charla</p>
          </div>
        )}
      </section>
    </div>
  );
}
