"use client";

import { MessageSquareShare } from "lucide-react";
import { CabeceraTarjeta } from "./configuracion-ui";
import { Card, CardContent } from "@/components/interfaz/tarjeta";
import { Boton } from "@/components/interfaz/boton";
import { Label } from "@/components/interfaz/etiqueta";
import { Switch } from "@/components/interfaz/interruptor";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";

const TEXTO_SIN_TUNEL = "Falta configurar CHAT_WEB_SECRETO y CHAT_WEB_URL en el servidor";

const fechaCorta = (iso) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" });

function Fila({ id, titulo, texto, checked, disabled, ocupado, onCambio }) {
  const idTexto = `${id}-descripcion`;
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-secondary/40 p-4">
      <div className="space-y-1 min-w-0">
        <Label htmlFor={id}>{titulo}</Label>
        <p id={idTexto} className="text-xs text-muted-foreground leading-relaxed">{texto}</p>
      </div>
      <Switch id={id} checked={checked} disabled={disabled} aria-busy={ocupado} aria-describedby={idTexto} onCheckedChange={onCambio} />
    </div>
  );
}

// Los dos interruptores del chat web (solo admin), con su estado en `tema`.
export function TarjetaChatWeb({ tema }) {
  const { config, errorCarga, reintentar, guardando, cambiarTunel, cambiarWhatsappSoloBot } = tema;
  const error = tema.error ?? errorCarga;

  const sinTunel = config ? !config.tunelDisponible && !config.chatWebActivo : false;
  const textoTunel = sinTunel
    ? TEXTO_SIN_TUNEL
    : config?.chatWebActivo
      ? `Prendido${config.chatWebDesde ? `. Desde ${fechaCorta(config.chatWebDesde)}` : ""}: los clientes nuevos siguen la charla en el chat web. Al apagarlo, los chats ya abiertos siguen funcionando.`
      : "Apagado: José contesta todo por WhatsApp.";

  return (
    <Card>
      <CabeceraTarjeta
        icon={MessageSquareShare}
        titulo="Chat web"
        descripcion="Pasar la charla de los clientes nuevos de WhatsApp a un chat web."
      />
      <CardContent className="space-y-4">
        <Fila
          id="cfg-chat-web"
          titulo="Chat web (túnel)"
          texto={textoTunel}
          checked={Boolean(config?.chatWebActivo)}
          disabled={!config || sinTunel}
          ocupado={guardando}
          onCambio={cambiarTunel}
        />
        <Fila
          id="cfg-whatsapp-solo-bot"
          titulo="Los asesores no mandan por WhatsApp"
          texto="Prendido: solo el admin puede responder por WhatsApp desde el panel; los asesores responden por la web. José y los avisos automáticos no cambian."
          checked={Boolean(config?.whatsappSoloBot)}
          disabled={!config}
          ocupado={guardando}
          onCambio={cambiarWhatsappSoloBot}
        />
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{error}</span>
              {errorCarga && !config && (
                <Boton type="button" variant="outline" size="sm" onClick={reintentar}>
                  Reintentar
                </Boton>
              )}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
