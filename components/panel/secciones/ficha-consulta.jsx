"use client";

import { useEffect, useId, useRef } from "react";
import { ChevronLeft, MessageCircle, RefreshCw, ArrowRight } from "lucide-react";
import { BARRA_DISCRETA } from "@/lib/barra-discreta";
import { quienAtiende } from "@/lib/consultas-celular";
import { Avatar, datosDelCliente, tituloConsulta } from "./consulta-comun";
import { MiniaturaUsado } from "./miniatura-usado";

// Fila "etiqueta gris a la izquierda / valor a la derecha" de la ficha.
export function FilaFicha({ etiqueta, children }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#1a252c] px-[18px] py-2.5 text-sm last:border-b-0">
      <dt className="text-[#8696a0]">{etiqueta}</dt>
      <dd className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 text-right font-semibold text-[#e9edef] break-words">{children}</dd>
    </div>
  );
}

function Bloque({ titulo, children }) {
  return (
    <section aria-label={titulo} className="border-t-8 border-[#0b141a] bg-[#111b21] py-1">
      <h3 className="px-[18px] pb-1.5 pt-3 text-xs font-semibold uppercase tracking-wide text-[#00a884]">{titulo}</h3>
      {children}
    </section>
  );
}

const clasesAccion = "flex min-h-14 w-[104px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1.5 py-3 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400";
const SECUNDARIA = "border-[#222d34] bg-[#111b21] font-medium text-[#00a884]";
const PRINCIPAL = "border-[#00a884] bg-[#00a884] font-bold text-[#0b141a]";

// Héroe de la ficha: avatar, título, datos del cliente y las tres acciones grandes.
export function HeroeFicha({ consulta: c, whatsapp, accion, onAccion, onActualizar }) {
  return (
    <div className="bg-[#111b21] px-4 pb-4 pt-5 text-center">
      <Avatar consulta={c} tamano="mx-auto mb-2.5 size-20 bg-[#2a3942] text-[#aebac1]" />
      <h3 className="text-xl font-semibold text-[#e9edef]">{tituloConsulta(c)}</h3>
      <p className="mt-0.5 text-sm text-[#8696a0]">{datosDelCliente(c)}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        {accion && (
          <button type="button" onClick={onAccion} className={`${clasesAccion} ${PRINCIPAL}`}>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
            {accion.texto}
          </button>
        )}
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={c.nombre ? `Abrir WhatsApp de ${c.nombre}` : "Abrir WhatsApp del cliente"}
            className={`${clasesAccion} ${SECUNDARIA}`}
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            WhatsApp
          </a>
        )}
        <button type="button" onClick={onActualizar} className={`${clasesAccion} ${SECUNDARIA}`}>
          <RefreshCw className="h-5 w-5" aria-hidden="true" />
          Actualizar
        </button>
      </div>
    </div>
  );
}

// Ficha a pantalla completa, solo en el celular. `heroe` y `filasEstado` los arma Consultas (tiene la consulta y
// sus acciones); lo que viene del detalle de la charla (quién atiende, respuestas y fotos) lo pone ChatConsulta.
export function FichaConsulta({ heroe, filasEstado, botPausado, respuestas, fotosUsado, onCerrar }) {
  const idTitulo = useId();
  const volverRef = useRef(null);
  const atiende = quienAtiende(botPausado);

  // Al abrir, el foco va a "Volver"; al cerrar, vuelve a donde estaba.
  useEffect(() => {
    const anterior = document.activeElement;
    volverRef.current?.focus();
    return () => {
      const destino = anterior?.isConnected ? anterior : document.querySelector("[data-abre-ficha]");
      destino?.focus();
    };
  }, []);

  useEffect(() => {
    const alTecla = (e) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", alTecla);
    return () => document.removeEventListener("keydown", alTecla);
  }, [onCerrar]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={idTitulo} className="fixed inset-0 z-[60] flex flex-col bg-[#111b21] md:hidden">
      <header className="flex shrink-0 items-center gap-1 bg-[#1f2c34] px-1 py-1.5">
        <button
          ref={volverRef}
          type="button"
          onClick={onCerrar}
          aria-label="Volver a la charla"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#aebac1] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
        <h2 id={idTitulo} className="text-[17px] font-semibold text-[#e9edef]">Ficha de la consulta</h2>
      </header>
      <div className={`min-h-0 flex-1 overflow-y-auto ${BARRA_DISCRETA}`}>
        {heroe}
        <Bloque titulo="Estado">
          <dl>
            {filasEstado}
            <FilaFicha etiqueta="La atiende">{atiende.ficha}</FilaFicha>
          </dl>
        </Bloque>
        <Bloque titulo={`Datos de la consulta (${respuestas.length})`}>
          {respuestas.length === 0 ? (
            <p className="px-[18px] py-3 text-sm text-[#8696a0]">Todavía no hay datos de esta consulta</p>
          ) : (
            <dl>
              {respuestas.map((r, i) => (
                <FilaFicha key={i} etiqueta={r.pregunta}>{r.respuesta}</FilaFicha>
              ))}
            </dl>
          )}
        </Bloque>
        {fotosUsado.length > 0 && (
          <Bloque titulo={`Fotos del usado (${fotosUsado.length})`}>
            <div className="flex flex-wrap gap-2 px-[18px] pb-3.5 pt-1.5">
              {fotosUsado.map((url, i) => (
                <MiniaturaUsado key={url} url={url} n={i + 1} />
              ))}
            </div>
          </Bloque>
        )}
      </div>
    </div>
  );
}
