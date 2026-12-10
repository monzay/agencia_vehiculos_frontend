"use client";

import { Fragment, useCallback, useId, useRef, useState } from "react";
import { CircleSlash, Globe, MessageCircle } from "lucide-react";
import { useCerrarFlotante } from "@/hooks/use-cerrar-flotante";
import { botonDeCanal } from "@/lib/consultas-celular";

// Selector Web / WhatsApp de la respuesta del asesor. Cada canal se deshabilita con su motivo (el interruptor de los
// asesores, la ventana de 24 h, el chat web sin configurar o que todavía no se leyó la configuración).
export function SelectorCanal({ canal, onCanal, opciones }) {
  const id = useId();
  const idTitulo = `${id}-titulo`;
  const hay = [
    { valor: "web", etiqueta: "Web", opcion: opciones.web },
    { valor: "whatsapp", etiqueta: "WhatsApp", opcion: opciones.whatsapp },
  ];
  const motivos = [...new Set(hay.filter(({ opcion }) => !opcion.habilitado).map(({ opcion }) => opcion.motivo))];
  return (
    <div role="radiogroup" aria-labelledby={idTitulo} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <span id={idTitulo} className="text-muted-foreground">Canal de respuesta</span>
      {hay.map(({ valor, etiqueta, opcion }) => (
        <Fragment key={valor}>
          <label className={`inline-flex items-center gap-1.5 ${opcion.habilitado ? "cursor-pointer" : "opacity-60"}`}>
            <input
              type="radio"
              name={`${id}-canal`}
              value={valor}
              checked={canal === valor}
              disabled={!opcion.habilitado}
              aria-describedby={!opcion.habilitado ? `${id}-motivo-${valor}` : undefined}
              onChange={() => onCanal(valor)}
            />
            {etiqueta}
          </label>
          {!opcion.habilitado && (
            <span id={`${id}-motivo-${valor}`} className="sr-only">
              {opcion.motivo}
            </span>
          )}
        </Fragment>
      ))}
      {motivos.length > 0 && (
        <span aria-hidden="true" className="text-amber-600">
          {motivos.join(". ")}
        </span>
      )}
    </div>
  );
}

// En el celular el canal es un botón dentro de la caja de texto: muestra por dónde sale la respuesta y, al tocarlo,
// abre el mismo selector de arriba en un panel que se cierra al elegir, con Escape o al tocar afuera.
// El panel se posiciona respecto de la barra de abajo (que es `relative`).
export function CanalEnLaCaja({ canal, onCanal, opciones }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);
  const botonRef = useRef(null);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarFlotante(abierto, ref, () => {
    cerrar();
    botonRef.current?.focus();
  });
  const { etiqueta, aria, tono } = botonDeCanal(canal);
  const Icono = tono === "whatsapp" ? MessageCircle : tono === "neutro" ? CircleSlash : Globe;
  return (
    <div ref={ref} className="shrink-0 self-end md:hidden">
      <button
        ref={botonRef}
        type="button"
        aria-label={aria}
        aria-haspopup="true"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
        className={`mb-0.5 inline-flex h-10 items-center gap-1 rounded-full px-3 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 ${
          tono === "whatsapp" ? "bg-[#0c2a1d] text-[#25d366]" : tono === "neutro" ? "bg-[#233138] text-[#aebac1]" : "bg-[#0d2330] text-[#53bdeb]"
        }`}
      >
        <Icono className="h-4 w-4" aria-hidden="true" />
        {etiqueta}
      </button>
      {!canal && (
        <ul data-testid="motivos-sin-canal" className="absolute bottom-full left-3 right-3 mb-1 text-xs text-amber-500 md:hidden">
          {[...new Set([opciones.web, opciones.whatsapp].map((o) => o.motivo))].map((motivo) => (
            <li key={motivo}>{motivo}</li>
          ))}
        </ul>
      )}
      {abierto && (
        <div className="absolute bottom-full left-3 right-3 z-20 mb-2 rounded-xl bg-[#233138] p-3 shadow-[0_10px_30px_rgba(0,0,0,.5)]">
          <SelectorCanal
            canal={canal}
            onCanal={(valor) => {
              onCanal(valor);
              cerrar();
            }}
            opciones={opciones}
          />
        </div>
      )}
    </div>
  );
}
