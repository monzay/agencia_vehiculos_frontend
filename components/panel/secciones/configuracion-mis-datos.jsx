"use client";

import { UserCog, Lock } from "lucide-react";
import { CabeceraTarjeta } from "./configuracion-ui";
import { Card, CardContent, CardFooter } from "@/components/interfaz/tarjeta";
import { Boton } from "@/components/interfaz/boton";
import { Input } from "@/components/interfaz/entrada";
import { Label } from "@/components/interfaz/etiqueta";
import { Badge } from "@/components/interfaz/insignia";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";

export function TarjetaMisDatos({ tema, rol }) {
  const { form, cambiarCampo, sucio, guardando, error, ok, guardar } = tema;

  function enviar(e) {
    e.preventDefault();
    guardar();
  }

  return (
    <Card>
      <CabeceraTarjeta
        icon={UserCog}
        titulo="Mis datos"
        descripcion="Editá tu nombre y tu email de acceso."
        accion={<Badge variant="secondary" className="uppercase text-[10px] tracking-wide">{rol}</Badge>}
      />
      <form onSubmit={enviar}>
        <CardContent className="space-y-5">
          <div className="grid gap-2">
            <Label htmlFor="cfg-nombre">Nombre</Label>
            <Input id="cfg-nombre" value={form.nombre} onChange={(e) => cambiarCampo("nombre", e.target.value)} placeholder="Tu nombre" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cfg-email">Email (usuario para ingresar)</Label>
            <Input id="cfg-email" type="email" value={form.email} onChange={(e) => cambiarCampo("email", e.target.value)} placeholder="admin@agencia.com" />
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {ok && (
            <Alert>
              <AlertDescription>Datos actualizados.</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="justify-between gap-3 border-t pt-4">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">La contraseña no se edita desde acá.</span>
          </p>
          <Boton type="submit" disabled={!sucio || guardando}>
            {guardando ? "Guardando…" : "Guardar cambios"}
          </Boton>
        </CardFooter>
      </form>
    </Card>
  );
}
