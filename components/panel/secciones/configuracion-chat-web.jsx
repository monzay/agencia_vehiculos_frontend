"use client";

import { CLASE_FILA, CLASE_INTERRUPTOR, ErrorDeCarga } from "./configuracion-ui";
import { Label } from "@/components/interfaz/etiqueta";
import { Switch } from "@/components/interfaz/interruptor";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";
import { cn } from "@/lib/utilidades";

const TEXTO_SIN_TUNEL = "Falta configurar CHAT_WEB_SECRETO y CHAT_WEB_URL en el servidor";

const fechaCorta = (iso) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" });

function Fila({ id, titulo, texto, checked, disabled, ocupado, onCambio }) {
  const idTexto = `${id}-descripcion`;
  return (
    <div className={cn(CLASE_FILA, "first:border-t-0 first:pt-0")}>
      <div className="space-y-1 min-w-0">
        <Label htmlFor={id} className="leading-snug">{titulo}</Label>
        <p id={idTexto} className="text-xs text-muted-foreground leading-relaxed">{texto}</p>
      </div>
      <Switch id={id} className={CLASE_INTERRUPTOR} checked={checked} disabled={disabled} aria-busy={ocupado} aria-describedby={idTexto} onCheckedChange={onCambio} />
    </div>
  );
}

// Los dos interruptores del chat web (solo admin), con su estado en `tema`.
export function TarjetaChatWeb({ tema }) {
  const { config, errorCarga, reintentar, guardando, error, cambiarTunel, cambiarWhatsappSoloBot } = tema;

  const sinTunel = config ? !config.tunelDisponible && !config.chatWebActivo : false;
  const textoTunel = sinTunel
    ? TEXTO_SIN_TUNEL
    : config?.chatWebActivo
      ? `Prendido${config.chatWebDesde ? `. Desde ${fechaCorta(config.chatWebDesde)}` : ""}: los clientes nuevos siguen la charla en el chat web. Al apagarlo, los chats ya abiertos siguen funcionando.`
      : "Apagado: José contesta todo por WhatsApp.";

  return (
    <div>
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
      <div className="mt-3 space-y-3 empty:hidden">
        {errorCarga && !config && <ErrorDeCarga mensaje={errorCarga} onReintentar={reintentar} />}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}
