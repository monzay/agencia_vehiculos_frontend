"use client";

import { Scale, Users } from "lucide-react";
import { CabeceraTarjeta } from "./configuracion-ui";
import { Card, CardContent } from "@/components/interfaz/tarjeta";
import { Label } from "@/components/interfaz/etiqueta";
import { Switch } from "@/components/interfaz/interruptor";
import { Separator } from "@/components/interfaz/separador";
import { Badge } from "@/components/interfaz/insignia";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";

export function TarjetaReparto({ tema }) {
  const { repartoActivo, asesoresReparto, activosEnReparto, guardandoReparto, guardandoAsesorId, errorReparto, alternarReparto, alternarAsesor } = tema;

  return (
    <Card>
      <CabeceraTarjeta
        icon={Scale}
        titulo="Repartición de consultas"
        descripcion="Controlá cómo se reparten las consultas entre asesores."
      />
      <CardContent className="space-y-6">
        {/* Toggle global */}
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-secondary/40 p-4">
          <div className="space-y-1 min-w-0">
            <Label htmlFor="cfg-reparto">Reparto por turnos</Label>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {repartoActivo
                ? "Activado: las consultas que llegan sin link se reparten por turnos entre los asesores habilitados. Las que llegan por el link de un asesor son siempre suyas."
                : "Desactivado: las consultas que llegan sin link quedan sin asignar. Las que llegan por el link de un asesor siguen siendo suyas."}
            </p>
          </div>
          <Switch id="cfg-reparto" checked={repartoActivo} onCheckedChange={alternarReparto} disabled={guardandoReparto} />
        </div>

        <Separator />

        {/* Asesores en la repartición */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Users className="w-3.5 h-3.5" /> Asesores en la repartición
            </span>
            <Badge variant="secondary">{activosEnReparto} activos</Badge>
          </div>

          {asesoresReparto.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">No hay asesores cargados.</p>
          ) : (
            <div className="rounded-lg border border-border divide-y divide-border overflow-hidden">
              {asesoresReparto.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-secondary/40 transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm text-foreground truncate">{a.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      {!a.activo ? "Inactivo" : a.recibeConsultas ? "Recibe consultas" : "Excluido del reparto"}
                    </p>
                  </div>
                  <Switch
                    checked={a.recibeConsultas}
                    onCheckedChange={() => alternarAsesor(a)}
                    disabled={!a.activo || guardandoAsesorId === a.id}
                  />
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-muted-foreground leading-relaxed">
            Un asesor excluido no recibe consultas del turno, pero sí las de su propio link. Si ninguno participa, las consultas sin link quedan sin asignar.
          </p>
        </div>

        {errorReparto && (
          <Alert variant="destructive">
            <AlertDescription>{errorReparto}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
