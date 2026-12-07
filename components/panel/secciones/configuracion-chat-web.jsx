"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquareShare } from "lucide-react";
import { obtenerConfigChatWeb, cambiarConfigChatWeb } from "@/lib/api-chat-web";
import { CabeceraTarjeta } from "./configuracion-ui";
import { Card, CardContent } from "@/components/interfaz/tarjeta";
import { Label } from "@/components/interfaz/etiqueta";
import { Switch } from "@/components/interfaz/interruptor";
import { Alert, AlertDescription } from "@/components/interfaz/alerta";

const fechaCorta = (iso) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" });

function Fila({ id, titulo, texto, checked, disabled, onCambio }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-secondary/40 p-4">
      <div className="space-y-1 min-w-0">
        <Label htmlFor={id}>{titulo}</Label>
        <p className="text-xs text-muted-foreground leading-relaxed">{texto}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCambio} disabled={disabled} />
    </div>
  );
}

// Los dos interruptores del chat web (solo admin). Cada cambio hace el PUT y vuelve a leer la configuración.
export function TarjetaChatWeb() {
  const [config, setConfig] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const leer = useCallback(async () => {
    try {
      setConfig(await obtenerConfigChatWeb());
    } catch (err) {
      setError(err.message || "No se pudo leer la configuración del chat web.");
    }
  }, []);

  // La primera lectura: el setState va dentro de la promesa, no en el cuerpo del efecto.
  useEffect(() => {
    let vigente = true;
    obtenerConfigChatWeb()
      .then((c) => vigente && setConfig(c))
      .catch((err) => vigente && setError(err.message || "No se pudo leer la configuración del chat web."));
    return () => {
      vigente = false;
    };
  }, []);

  async function cambiar(cambios) {
    setGuardando(true);
    setError(null);
    try {
      await cambiarConfigChatWeb(cambios);
      await leer();
    } catch (err) {
      setError(err.message || "No se pudo guardar el cambio.");
    } finally {
      setGuardando(false);
    }
  }

  const tunelBloqueado = config ? !config.tunelDisponible && !config.chatWebActivo : true;
  const textoTunel = config?.chatWebActivo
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
          texto={config && !config.tunelDisponible && !config.chatWebActivo ? "Falta configurar CHAT_WEB_SECRETO y CHAT_WEB_URL en el servidor" : textoTunel}
          checked={Boolean(config?.chatWebActivo)}
          disabled={guardando || tunelBloqueado}
          onCambio={(valor) => cambiar({ chatWebActivo: valor })}
        />
        <Fila
          id="cfg-whatsapp-solo-bot"
          titulo="Los asesores no mandan por WhatsApp"
          texto="Prendido: solo el admin puede responder por WhatsApp desde el panel; los asesores responden por la web. José y los avisos automáticos no cambian."
          checked={Boolean(config?.whatsappSoloBot)}
          disabled={guardando || !config}
          onCambio={(valor) => cambiar({ whatsappSoloBot: valor })}
        />
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
