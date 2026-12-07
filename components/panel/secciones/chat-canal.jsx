"use client";

import { opcionesDeCanal } from "@/lib/panel-chat-web";

// Selector Web / WhatsApp de la respuesta del asesor. Web va elegido de entrada; WhatsApp se deshabilita
// con su motivo (el interruptor de los asesores o la ventana de 24 h).
export function SelectorCanal({ canal, onCanal, opciones }) {
  const hay = [
    { valor: "web", etiqueta: "Web", opcion: opciones.web },
    { valor: "whatsapp", etiqueta: "WhatsApp", opcion: opciones.whatsapp },
  ];
  return (
    <div role="radiogroup" aria-label="Canal" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <span className="text-muted-foreground">Responder por</span>
      {hay.map(({ valor, etiqueta, opcion }) => (
        <label key={valor} className={`inline-flex items-center gap-1.5 ${opcion.habilitado ? "cursor-pointer" : "opacity-60"}`}>
          <input
            type="radio"
            name="canal-respuesta"
            value={valor}
            checked={canal === valor}
            disabled={!opcion.habilitado}
            onChange={() => onCanal(valor)}
          />
          {etiqueta}
        </label>
      ))}
      {!opciones.whatsapp.habilitado && <span className="text-amber-600">{opciones.whatsapp.motivo}</span>}
    </div>
  );
}

/** El canal que de verdad se usa: si el elegido quedó deshabilitado (la ventana se cerró), vuelve a la web. */
export function canalEfectivo(canal, opciones) {
  return opciones[canal]?.habilitado ? canal : "web";
}

export { opcionesDeCanal };
