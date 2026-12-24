"use client";

import { useId } from "react";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utilidades";

export const SIN_DEFINIR = "sin_definir";

const CLASE_OPCION =
  "min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 max-sm:flex-1 sm:min-h-8";

// "Sin definir" elegida va en ámbar: es un dato que falta.
const claseElegida = (valor) =>
  valor === SIN_DEFINIR
    ? "data-[state=checked]:bg-secondary data-[state=checked]:text-amber-500"
    : "data-[state=checked]:bg-foreground data-[state=checked]:text-background";

// Una pregunta con sus opciones a la vista. Lo que depende de la respuesta va como hijo, en la misma fila.
// `deADos`: en el teléfono las opciones van de a dos por renglón.
export function PreguntaOpciones({ pregunta, opciones, valor, onCambio, deADos = false, children }) {
  const idPregunta = useId();

  return (
    <div className="grid gap-3 border-t border-border py-3.5 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-5">
        <span id={idPregunta} className="text-sm font-medium">
          {pregunta}
        </span>
        <RadioGroup.Root
          aria-labelledby={idPregunta}
          value={valor}
          onValueChange={onCambio}
          className={cn(
            "relative gap-0.5 rounded-[9px] border border-border bg-background p-[3px]",
            deADos ? "grid grid-cols-2 sm:flex" : "flex"
          )}
        >
          {opciones.map((opcion) => (
            <RadioGroup.Item
              key={opcion.valor}
              value={opcion.valor}
              className={cn(CLASE_OPCION, "text-muted-foreground data-[state=unchecked]:hover:text-foreground", claseElegida(opcion.valor))}
            >
              {opcion.texto}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </div>
      {children}
    </div>
  );
}
