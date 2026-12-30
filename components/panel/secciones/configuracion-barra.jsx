import { Alert, AlertDescription } from "@/components/interfaz/alerta";
import { Boton } from "@/components/interfaz/boton";
import { cn } from "@/lib/utilidades";

const unir = (nombres) => (nombres.length < 2 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`);

// Barra fija abajo de las partes con formulario. "Guardar" manda el formulario `formId`.
// `otras`: nombres de otras partes que comparten el guardado y tienen cambios.
export function BarraGuardado({ formId, sucio, guardando, error, ok, textoOk, otras = [], onDescartar }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 -mb-4 border-t border-border bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 lg:mx-0 lg:px-0">
      {error && (
        <Alert variant="destructive" className="mb-3">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div role="status" className="mr-auto min-w-0 text-sm">
          <p className={cn("font-medium", sucio ? "text-amber-500" : "text-muted-foreground")}>{sucio ? "Cambios sin guardar" : "Todo guardado"}</p>
          {otras.length > 0 && <p className="text-xs text-muted-foreground">{`También hay cambios en ${unir(otras)}`}</p>}
          {ok && !sucio && <p className="text-xs text-muted-foreground">{textoOk}</p>}
        </div>
        {/* Los botones van juntos: si no entran al lado del estado, bajan los dos. */}
        <div className="ml-auto flex items-center gap-3">
          <Boton type="button" variant="ghost" onClick={onDescartar} disabled={!sucio || guardando}>
            Descartar
          </Boton>
          <Boton type="submit" form={formId} disabled={!sucio || guardando}>
            {guardando ? "Guardando…" : "Guardar"}
          </Boton>
        </div>
      </div>
    </div>
  );
}
