"use client";

import { Users } from "lucide-react";
import { CLASE_FILA, CLASE_INTERRUPTOR } from "./configuracion-ui";
import { Label } from "@/components/interfaz/etiqueta";
import { Switch } from "@/components/interfaz/interruptor";
import { Badge } from "@/components/interfaz/insignia";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";
import { cn } from "@/lib/utilidades";

export function TarjetaReparto({ tema }) {
  const { repartoActivo, asesoresReparto, activosEnReparto, guardandoReparto, guardandoAsesorId, errorReparto, alternarReparto, alternarAsesor } = tema;

  return (
    <div>
      <div className={cn(CLASE_FILA, "border-t-0 pt-0")}>
        <div className="space-y-1 min-w-0">
          <Label htmlFor="cfg-reparto">Reparto por turnos</Label>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {repartoActivo
              ? "Activado: las consultas que llegan sin link se reparten por turnos entre los asesores habilitados. Las que llegan por el link de un asesor son siempre suyas."
              : "Desactivado: las consultas que llegan sin link quedan sin asignar. Las que llegan por el link de un asesor siguen siendo suyas."}
          </p>
        </div>
        <Switch id="cfg-reparto" className={CLASE_INTERRUPTOR} checked={repartoActivo} onCheckedChange={alternarReparto} disabled={guardandoReparto} />
      </div>

      <div className={CLASE_FILA}>
        <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <Users className="w-3.5 h-3.5" /> Asesores en la repartición
        </span>
        <Badge variant="secondary">{activosEnReparto} activos</Badge>
      </div>

      {asesoresReparto.length === 0 ? (
        <p className="border-t border-border py-3 text-sm text-muted-foreground">No hay asesores cargados.</p>
      ) : (
        asesoresReparto.map((a) => (
          <div key={a.id} className={CLASE_FILA}>
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{a.nombre}</p>
              <p className="text-xs text-muted-foreground">
                {!a.activo ? "Inactivo" : a.recibeConsultas ? "Recibe consultas" : "Excluido del reparto"}
              </p>
            </div>
            <Switch
              className={CLASE_INTERRUPTOR}
              aria-label={`${a.nombre} recibe consultas`}
              checked={a.recibeConsultas}
              onCheckedChange={() => alternarAsesor(a)}
              disabled={!a.activo || guardandoAsesorId === a.id}
            />
          </div>
        ))
      )}

      <p className="border-t border-border pt-3 text-xs text-muted-foreground leading-relaxed">
        Un asesor excluido no recibe consultas del turno, pero sí las de su propio link. Si ninguno participa, las consultas sin link quedan sin asignar.
      </p>

      {errorReparto && (
        <Alert variant="destructive" className="mt-3">
          <AlertDescription>{errorReparto}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
