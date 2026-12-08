"use client";

import { CheckCheck, Clock } from "lucide-react";
import { horaCorta } from "@/lib/chat";
import { partesDelTexto } from "@/lib/chat-enlaces";
import { FotosDelAuto } from "./fotos-del-auto";

/** Texto de José o del asesor: solo las direcciones del catálogo que arma `partesDelTexto` son enlaces. */
function TextoConEnlaces({ texto }) {
  const hostDeLaPagina = typeof window === "undefined" ? "" : window.location.host;
  const partes = partesDelTexto(texto, { hostDeLaPagina, sitio: process.env.NEXT_PUBLIC_SITE_URL });
  return partes.map((parte, i) =>
    parte.tipo === "enlace" ? (
      <a key={i} href={parte.href} className="break-all text-[#53bdeb] underline">
        {parte.texto}
      </a>
    ) : (
      parte.texto
    ),
  );
}

/** Cola de la burbuja (8×13): del mismo color, pegada a la esquina de arriba del lado del autor. */
function Cola({ esCliente }) {
  return (
    <svg aria-hidden="true" width="8" height="13" viewBox="0 0 8 13" className={`absolute top-0 ${esCliente ? "-right-[7px] fill-[#144d37]" : "-left-[7px] fill-[#242626]"}`}>
      <path d={esCliente ? "M0 0h8L0 13z" : "M8 0H0l8 13z"} />
    </svg>
  );
}

/**
 * Una burbuja. El texto del mensaje siempre se muestra como texto, nunca como HTML. Solo en los mensajes de José y
 * del asesor, las direcciones del catálogo de la agencia son enlaces (el `href` lo arma `lib/chat-enlaces.js`).
 * `estado`: "enviando" | "enviado" | "error" para los mensajes del cliente que todavía no volvieron del servidor.
 * `conCola`: primera burbuja de la tanda del mismo autor.
 */
export function Burbuja({ mensaje, estado, alReintentar, conCola = false }) {
  const esCliente = mensaje.autor === "cliente";
  const esAsesor = mensaje.autor === "asesor";
  const lado = esCliente ? "self-end bg-[#144d37]" : "self-start bg-[#242626]";
  const esquinaDeLaCola = conCola ? (esCliente ? "rounded-tr-none" : "rounded-tl-none") : "";
  const hora = mensaje.hora && horaCorta(mensaje.hora);
  return (
    <li className={`relative flex max-w-[80%] flex-col rounded-2xl px-2.5 py-1.5 text-base leading-snug text-white ${lado} ${esquinaDeLaCola} ${conCola ? "mt-2" : ""}`}>
      {conCola && <Cola esCliente={esCliente} />}
      {esAsesor && <span className="mb-0.5 text-xs font-semibold text-[#21c063]">Asesor de Ortega Automotores</span>}
      {esCliente && <span className="sr-only">Vos:</span>}
      {!esCliente && !esAsesor && <span className="sr-only">José:</span>}
      <FotosDelAuto fotos={mensaje.fotos} />
      <div className="relative">
        <p className="whitespace-pre-wrap break-words">
          {esCliente ? mensaje.texto : <TextoConEnlaces texto={mensaje.texto} />}
          <span aria-hidden="true" className={`inline-block ${esCliente ? "w-[4.75rem]" : "w-12"}`} />
        </p>
        <span className="absolute bottom-0 right-0 flex items-center gap-1 text-[11px] leading-none text-white/60">
          {hora && <time dateTime={mensaje.hora}>{hora}</time>}
          {esCliente && estado === "enviando" && (
            <>
              <Clock aria-hidden="true" className="size-3" />
              <span className="sr-only">Enviando…</span>
            </>
          )}
          {esCliente && estado !== "enviando" && estado !== "error" && <CheckCheck role="img" aria-label="Enviado" className="size-4 text-[#53bdeb]" />}
        </span>
      </div>
      {estado === "error" && (
        <button type="button" onClick={alReintentar} className="mt-1 min-h-10 self-end rounded text-xs font-medium text-[#ffb4ab] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
          No se envió. Tocá para reintentar
        </button>
      )}
    </li>
  );
}
