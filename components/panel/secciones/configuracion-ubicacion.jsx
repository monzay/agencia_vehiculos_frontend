"use client";

import { MapPin, ExternalLink, ChevronDown, ChevronRight } from "lucide-react";
import { CabeceraTarjeta } from "./configuracion-ui";
import { Card, CardContent, CardFooter } from "@/components/interfaz/tarjeta";
import { Boton } from "@/components/interfaz/boton";
import { Input } from "@/components/interfaz/entrada";
import { Label } from "@/components/interfaz/etiqueta";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";

export function TarjetaUbicacion({ tema }) {
  const { form, cambiarCampo, manual, setManual, coordsGuardadas, sucio, guardando, error, ok, guardar } = tema;
  const campo = (clave) => (e) => cambiarCampo(clave, e.target.value);

  function enviar(e) {
    e.preventDefault();
    guardar();
  }

  return (
    <Card>
      <CabeceraTarjeta
        icon={MapPin}
        titulo="Ubicación de la agencia"
        descripcion="El bot la manda sola al terminar una consulta de vehículo o de venta."
      />

      <form onSubmit={enviar}>
        <CardContent className="space-y-5">
          <div className="grid gap-2">
            <Label htmlFor="ubi-nombre">Nombre del local</Label>
            <Input id="ubi-nombre" value={form.nombre} onChange={campo("nombre")} placeholder="Ortega Automotores" />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="ubi-direccion">Dirección</Label>
            <Input id="ubi-direccion" value={form.direccion} onChange={campo("direccion")} placeholder="Av. Siempreviva 742, San Salvador de Jujuy" />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="ubi-maps">Link de Google Maps</Label>
            <Input
              id="ubi-maps"
              value={form.mapsUrl}
              onChange={campo("mapsUrl")}
              placeholder="https://maps.app.goo.gl/… o https://www.google.com/maps/place/…"
            />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Buscá tu local en Google Maps, tocá <span className="text-foreground">Compartir</span> y pegá el link acá.
              Las coordenadas se sacan solas.
            </p>
          </div>

          {/* Estado de las coordenadas ya guardadas */}
          <div className="rounded-lg border border-border bg-secondary/40 px-4 py-3 space-y-2">
            {coordsGuardadas ? (
              <p className="text-xs text-muted-foreground">
                <span className="text-foreground font-medium">Coordenadas guardadas:</span> {coordsGuardadas}{" "}
                <a
                  href={`https://www.google.com/maps?q=${encodeURIComponent(coordsGuardadas)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline hover:text-foreground"
                >
                  ver el pin <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Todavía no hay coordenadas. Sin ellas el bot no puede mandar el pin del mapa.
              </p>
            )}

            <button
              type="button"
              onClick={() => setManual((m) => !m)}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {manual ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              Escribir las coordenadas a mano
            </button>

            {manual && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="grid gap-2">
                  <Label htmlFor="ubi-lat">Latitud</Label>
                  <Input id="ubi-lat" inputMode="decimal" value={form.latitud} onChange={campo("latitud")} placeholder="-24.2153017" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="ubi-lng">Longitud</Label>
                  <Input id="ubi-lng" inputMode="decimal" value={form.longitud} onChange={campo("longitud")} placeholder="-65.2769767" />
                </div>
              </div>
            )}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {ok && (
            <Alert>
              <AlertDescription>Ubicación actualizada.</AlertDescription>
            </Alert>
          )}
        </CardContent>

        <CardFooter className="justify-end border-t pt-4">
          <Boton type="submit" disabled={!sucio || guardando}>
            {guardando ? "Guardando…" : "Guardar ubicación"}
          </Boton>
        </CardFooter>
      </form>
    </Card>
  );
}
