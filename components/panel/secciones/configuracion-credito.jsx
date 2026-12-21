"use client";

import { Landmark, ExternalLink, TriangleAlert } from "lucide-react";
import { CabeceraTarjeta } from "./configuracion-ui";
import { Card, CardContent, CardFooter } from "@/components/interfaz/tarjeta";
import { Boton } from "@/components/interfaz/boton";
import { Label } from "@/components/interfaz/etiqueta";
import { Separator } from "@/components/interfaz/separador";
import { Badge } from "@/components/interfaz/insignia";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";

const fechaCorta = (iso) => new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });

export function TarjetaCredito({ tema }) {
  const { vigente, texto, cambiarTexto, cargando, errorCarga, puedePublicar, publicando, ok, publicar } = tema;
  const error = tema.error ?? errorCarga;

  return (
    <Card>
      <CabeceraTarjeta
        icon={Landmark}
        titulo="Verificación crediticia (BCRA)"
        descripcion="Semáforo de la Central de Deudores para el asesor. Es solo informativo: no cambia la temperatura ni descarta consultas."
        accion={vigente && <Badge variant="secondary">Versión {vigente.version}</Badge>}
      />
      <CardContent className="space-y-6">
        <Alert>
          <TriangleAlert className="w-4 h-4" />
          <AlertDescription>
            {vigente
              ? "Activa: el bot pide permiso y el CUIL a quien financia. El asesor ve el semáforo en Consultas."
              : "Al publicar la política, el bot empieza a pedir permiso y el CUIL a quien financia, y a consultar al BCRA. Antes hacen falta la autorización del BCRA para uso comercial, la base inscripta en la AAIP y la política revisada por un abogado."}
          </AlertDescription>
        </Alert>

        <Separator />

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="cfg-privacidad">Política de privacidad</Label>
            {vigente && (
              <a href="/privacidad" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                Ver página <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <textarea
            id="cfg-privacidad"
            value={texto}
            onChange={(e) => cambiarTexto(e.target.value)}
            disabled={cargando}
            rows={12}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <p className="text-xs text-muted-foreground">
            {vigente ? `Publicada el ${fechaCorta(vigente.publicado)}. Publicar crea una versión nueva; las anteriores se guardan.` : "Todavía no hay una política publicada."}
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {ok && (
          <Alert>
            <AlertDescription>Política publicada.</AlertDescription>
          </Alert>
        )}
      </CardContent>
      <CardFooter className="justify-end border-t pt-4">
        <Boton type="button" onClick={publicar} disabled={cargando || publicando || !puedePublicar}>
          {publicando ? "Publicando…" : "Publicar versión nueva"}
        </Boton>
      </CardFooter>
    </Card>
  );
}
