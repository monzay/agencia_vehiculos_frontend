"use client";

import { useId } from "react";

// Selector Web / WhatsApp de la respuesta del asesor. Web va elegido de entrada; WhatsApp se deshabilita
// con su motivo (el interruptor de los asesores, la ventana de 24 h o que todavía no se leyó la configuración).
export function SelectorCanal({ canal, onCanal, opciones }) {
  const id = useId();
  const idTitulo = `${id}-titulo`;
  const idMotivo = `${id}-motivo`;
  const hay = [
    { valor: "web", etiqueta: "Web", opcion: opciones.web },
    { valor: "whatsapp", etiqueta: "WhatsApp", opcion: opciones.whatsapp },
  ];
  return (
    <div role="radiogroup" aria-labelledby={idTitulo} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <span id={idTitulo} className="text-muted-foreground">Canal de respuesta</span>
      {hay.map(({ valor, etiqueta, opcion }) => (
        <label key={valor} className={`inline-flex items-center gap-1.5 ${opcion.habilitado ? "cursor-pointer" : "opacity-60"}`}>
          <input
            type="radio"
            name={`${id}-canal`}
            value={valor}
            checked={canal === valor}
            disabled={!opcion.habilitado}
            aria-describedby={!opcion.habilitado ? idMotivo : undefined}
            onChange={() => onCanal(valor)}
          />
          {etiqueta}
        </label>
      ))}
      {!opciones.whatsapp.habilitado && (
        <span id={idMotivo} className="text-amber-600">
          {opciones.whatsapp.motivo}
        </span>
      )}
    </div>
  );
}
