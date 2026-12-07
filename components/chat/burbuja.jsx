"use client";

import { horaCorta } from "@/lib/chat";
import { FotosDelAuto } from "./fotos-del-auto";

/**
 * Una burbuja. El texto del mensaje siempre se muestra como texto: nunca como HTML ni dentro de un enlace.
 * `estado`: "enviando" | "enviado" | "error" para los mensajes del cliente que todavía no volvieron del servidor.
 */
export function Burbuja({ mensaje, estado, alReintentar }) {
  const esCliente = mensaje.autor === "cliente";
  const esAsesor = mensaje.autor === "asesor";
  const colores = esCliente ? "self-end rounded-br-sm bg-[#1d5a3c]" : "self-start rounded-bl-sm bg-[#262628]";
  return (
    <li className={`flex max-w-[82%] flex-col rounded-xl px-2.5 py-1.5 text-[15px] leading-snug text-white shadow-sm ${colores}`}>
      {esAsesor && <span className="mb-0.5 text-xs font-semibold text-[#6fd3a0]">Asesor de Ortega Automotores</span>}
      {esCliente && <span className="sr-only">Vos:</span>}
      {!esCliente && !esAsesor && <span className="sr-only">José:</span>}
      <FotosDelAuto fotos={mensaje.fotos} />
      <p className="whitespace-pre-wrap break-words">{mensaje.texto}</p>
      <span className={`mt-0.5 flex items-center justify-end gap-1 text-[11px] ${esCliente ? "text-white/75" : "text-white/60"}`}>
        {mensaje.hora && horaCorta(mensaje.hora) && <time dateTime={mensaje.hora}>{horaCorta(mensaje.hora)}</time>}
        {esCliente && estado === "enviando" && <span>Enviando…</span>}
        {esCliente && estado !== "enviando" && estado !== "error" && (
          <span role="img" aria-label="Enviado" className="text-[#53bdeb]">
            ✓✓
          </span>
        )}
      </span>
      {estado === "error" && (
        <button type="button" onClick={alReintentar} className="mt-1 self-end rounded text-xs font-medium text-[#ffb4ab] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
          No se envió. Tocá para reintentar
        </button>
      )}
    </li>
  );
}
