"use client";

import { useCallback, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MessageCircle, MoreVertical, Info, ArrowRight, RefreshCw, CheckCircle2, Circle, UserCheck } from "lucide-react";
import { useCerrarFlotante } from "@/hooks/use-cerrar-flotante";
import { insigniasDeEstado } from "@/lib/consultas-celular";
import { Insignia } from "../ui/insignia";
import { Avatar, AvisoVendedor, datosDelCliente, tituloConsulta } from "./consulta-comun";

const clasesIcono = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#aebac1] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400";
const clasesItem = "flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left text-[14.5px] text-[#e9edef] hover:bg-[#182229] focus-visible:bg-[#182229] focus-visible:outline-none";

const ICONO_DE_INSIGNIA = { Atendida: CheckCircle2, Pendiente: Circle };

// Menú ⋮: Ver ficha, la acción principal (Avanzar / Ver trámite / Ver seña) y Actualizar.
function MenuMas({ accion, onAccion, onVerFicha, onActualizar }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);
  const botonRef = useRef(null);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarFlotante(abierto, ref, () => {
    cerrar();
    botonRef.current?.focus();
  });
  const elegir = (fn) => () => {
    cerrar();
    fn();
  };
  return (
    <div ref={ref} className="relative">
      <button
        ref={botonRef}
        type="button"
        aria-label="Más opciones"
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
        className={clasesIcono}
      >
        <MoreVertical className="h-5 w-5" aria-hidden="true" />
      </button>
      {abierto && (
        <div role="menu" aria-label="Más opciones" className="absolute right-0 top-full z-20 mt-1 w-52 rounded-[10px] bg-[#233138] py-1.5 shadow-[0_10px_30px_rgba(0,0,0,.5)]">
          <button type="button" role="menuitem" onClick={elegir(onVerFicha)} className={clasesItem}>
            <Info className="h-4 w-4 text-[#aebac1]" aria-hidden="true" /> Ver ficha
          </button>
          {accion && (
            <button type="button" role="menuitem" onClick={elegir(onAccion)} className={clasesItem}>
              <ArrowRight className="h-4 w-4 text-[#aebac1]" aria-hidden="true" /> {accion.texto}
            </button>
          )}
          <button type="button" role="menuitem" onClick={elegir(onActualizar)} className={clasesItem}>
            <RefreshCw className="h-4 w-4 text-[#aebac1]" aria-hidden="true" /> Actualizar
          </button>
        </div>
      )}
    </div>
  );
}

// Cabecera de la charla en el celular: un renglón (volver, quién es, WhatsApp y ⋮) y una línea de estado.
// Todo lo demás está en la ficha. Desde md se usa la cabecera de escritorio.
export function CabeceraCelular({ consulta: c, whatsapp, atendido, accion, onVolver, onAbrirFicha, onAccion, onActualizar, inactiva = false }) {
  return (
    <div className="shrink-0 md:hidden" inert={inactiva}>
      <header className="flex items-center gap-1 bg-[#1f2c34] px-1 py-1.5">
        <button type="button" onClick={onVolver} aria-label="Volver a las consultas" className={clasesIcono}>
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
        {c && <Avatar consulta={c} tamano="size-10 bg-[#2a3942] text-[#aebac1]" />}
        <button
          type="button"
          data-abre-ficha
          onClick={onAbrirFicha}
          disabled={!c}
          aria-label="Ver la ficha de la consulta"
          className="ml-1 min-h-10 min-w-0 flex-1 rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          <span className="block truncate text-base font-semibold text-[#e9edef]">{c ? tituloConsulta(c) : "Consulta"}</span>
          <span className="block truncate text-[12.5px] text-[#8696a0]">{c ? datosDelCliente(c) : "Conversación con el cliente"}</span>
        </button>
        {c && whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={c.nombre ? `Abrir WhatsApp de ${c.nombre}` : "Abrir WhatsApp del cliente"}
            className={`${clasesIcono} text-[#25d366]`}
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </a>
        )}
        {c && <MenuMas accion={accion} onAccion={onAccion} onVerFicha={onAbrirFicha} onActualizar={onActualizar} />}
      </header>
      {c && (
        <>
          <button
            type="button"
            onClick={onAbrirFicha}
            aria-label="Ver la ficha de la consulta: estado"
            className="flex min-h-10 w-full items-center gap-1.5 border-b border-[#222d34] bg-[#182229] px-3 py-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400"
          >
            {insigniasDeEstado({ clasificacion: c.clasificacion, atendido, asesor: c.asesor }).map((i) => {
              const Icono = i.clave === "seguimiento" ? ICONO_DE_INSIGNIA[i.texto] : i.clave === "asesor" && c.asesor ? UserCheck : null;
              return (
                <Insignia key={i.clave} variante={i.variante}>
                  {Icono && <Icono className="h-3 w-3" aria-hidden="true" />} {i.texto}
                </Insignia>
              );
            })}
            <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-[#8696a0]" aria-hidden="true" />
          </button>
          {!atendido && c.requiereVendedor && (
            <div className="border-b border-border bg-[#0b141a] px-3 py-1">
              <AvisoVendedor aviso={c.requiereVendedor} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
