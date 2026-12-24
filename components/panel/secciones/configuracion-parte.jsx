import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utilidades";
import { ID_TITULO_PARTE } from "./configuracion-ui";

// La parte elegida: su título (a donde va el foco al abrirla), una bajada, el contenido y, si la tiene, la barra.
// Hasta 1023 px el botón "Volver a Configuración" lleva de vuelta al índice.
export function VistaParte({ etiqueta, descripcion, onVolver, barra, className, children }) {
  return (
    <section
      aria-labelledby={ID_TITULO_PARTE}
      className={cn("flex min-h-[calc(100dvh-6rem)] min-w-0 max-w-3xl flex-col sm:min-h-[calc(100dvh-7rem)]", className)}
    >
      <button
        type="button"
        onClick={onVolver}
        className="-ml-2 mb-3 inline-flex self-start items-center gap-1 rounded-md px-2 py-2 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none lg:hidden"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Volver a Configuración
      </button>
      <h2 id={ID_TITULO_PARTE} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
        {etiqueta}
      </h2>
      <p className="mb-6 mt-1 text-sm leading-relaxed text-muted-foreground">{descripcion}</p>
      <div className="flex-1 pb-6">{children}</div>
      {barra}
    </section>
  );
}
