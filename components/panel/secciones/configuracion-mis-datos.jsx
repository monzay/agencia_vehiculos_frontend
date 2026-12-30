"use client";

import { Lock } from "lucide-react";
import { CLASE_CAMPO, ID_FORMULARIO } from "./configuracion-ui";
import { Input } from "@/components/interfaz/entrada";
import { Label } from "@/components/interfaz/etiqueta";
import { Badge } from "@/components/interfaz/insignia";

export function TarjetaMisDatos({ tema, rol }) {
  const { form, cambiarCampo, guardar } = tema;

  function enviar(e) {
    e.preventDefault();
    guardar();
  }

  return (
    <form id={ID_FORMULARIO} onSubmit={enviar} className="space-y-5">
      <div className="grid gap-2">
        <Label htmlFor="cfg-nombre">Nombre</Label>
        <Input className={CLASE_CAMPO} id="cfg-nombre" value={form.nombre} onChange={(e) => cambiarCampo("nombre", e.target.value)} placeholder="Tu nombre" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="cfg-email">Email (usuario para ingresar)</Label>
        <Input className={CLASE_CAMPO} id="cfg-email" type="email" value={form.email} onChange={(e) => cambiarCampo("email", e.target.value)} placeholder="admin@agencia.com" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>La contraseña no se edita desde acá.</span>
        </p>
        <Badge variant="secondary" className="uppercase text-[10px] tracking-wide">{rol}</Badge>
      </div>
    </form>
  );
}
