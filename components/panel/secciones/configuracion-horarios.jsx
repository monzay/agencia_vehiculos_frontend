"use client";

import { CLASE_CAMPO, CLASE_INTERRUPTOR, ID_FORMULARIO } from "./configuracion-ui";
import { Boton } from "@/components/interfaz/boton";
import { Input } from "@/components/interfaz/entrada";
import { Switch } from "@/components/interfaz/interruptor";
import { ORDEN } from "@/lib/horarios";
import { cn } from "@/lib/utilidades";

// Las dos horas de una franja. `tramo` distingue los nombres accesibles de la segunda ("tarde ").
function Franja({ nombre, tramo = "", desde, hasta, onDesde, onHasta, disabled }) {
  const horas = [
    { etiqueta: `Apertura ${tramo}${nombre}`, valor: desde, onCambio: onDesde },
    { etiqueta: `Cierre ${tramo}${nombre}`, valor: hasta, onCambio: onHasta },
  ];
  return (
    <div className="flex items-center gap-1.5">
      {horas.map(({ etiqueta, valor, onCambio }, i) => (
        <div key={etiqueta} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-sm text-muted-foreground">a</span>}
          <Input
            type="time"
            aria-label={etiqueta}
            value={valor}
            onChange={(e) => onCambio(e.target.value)}
            disabled={disabled}
            className={cn(CLASE_CAMPO, "w-26 px-2 scheme-dark max-sm:h-11 max-sm:w-28")}
          />
        </div>
      ))}
    </div>
  );
}

function FilaDia({ nombre, d, onCampo, onCortado, disabled }) {
  const textoCorte = d.cortado ? "Sacar el corte" : "Agregar corte";
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 border-t border-border py-2.5 first:border-t-0 @xl:min-h-14 @xl:grid-cols-[2rem_5.5rem_minmax(0,1fr)]">
      <Switch
        checked={d.abierto}
        onCheckedChange={(v) => onCampo("abierto", v)}
        disabled={disabled}
        aria-label={`${nombre} abierto`}
        className={CLASE_INTERRUPTOR}
      />
      <span className="text-sm font-medium">{nombre}</span>
      {d.abierto ? (
        <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 @xl:col-span-1">
          <Franja
            nombre={nombre}
            desde={d.apertura}
            hasta={d.cierre}
            onDesde={(v) => onCampo("apertura", v)}
            onHasta={(v) => onCampo("cierre", v)}
            disabled={disabled}
          />
          {d.cortado && (
            <Franja
              nombre={nombre}
              tramo="tarde "
              desde={d.apertura_2}
              hasta={d.cierre_2}
              onDesde={(v) => onCampo("apertura_2", v)}
              onHasta={(v) => onCampo("cierre_2", v)}
              disabled={disabled}
            />
          )}
          {/* Es el mismo botón con y sin corte, así el foco no se pierde al tocarlo. */}
          <button
            type="button"
            aria-label={`${textoCorte} ${nombre}`}
            onClick={() => onCortado(!d.cortado)}
            disabled={disabled}
            className="rounded-sm text-[13px] text-muted-foreground underline decoration-border underline-offset-4 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 max-sm:min-h-9"
          >
            {textoCorte}
          </button>
        </div>
      ) : (
        <span className="col-span-full text-sm text-muted-foreground @xl:col-span-1">Cerrado</span>
      )}
    </div>
  );
}

export function TarjetaHorarios({ tema }) {
  const { mapa, cambiarCampo, cambiarCortado, copiarElLunes, guardando, guardar } = tema;

  function enviar(e) {
    e.preventDefault();
    guardar();
  }

  return (
    <form id={ID_FORMULARIO} onSubmit={enviar}>
      {/* Con la parte angosta (teléfono o 1024 px), las horas van debajo del nombre del día. */}
      <div className="@container">
        {ORDEN.map(({ dia, nombre }) => (
          <FilaDia
            key={dia}
            nombre={nombre}
            d={mapa[dia]}
            onCampo={(campo, valor) => cambiarCampo(dia, campo, valor)}
            onCortado={(prendido) => cambiarCortado(dia, prendido)}
            disabled={guardando}
          />
        ))}
      </div>
      <Boton type="button" variant="outline" onClick={copiarElLunes} disabled={guardando} className="mt-3">
        Copiar el lunes a martes–viernes
      </Boton>
    </form>
  );
}
