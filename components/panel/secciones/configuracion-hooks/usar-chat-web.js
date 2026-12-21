import { useState } from "react";
import { obtenerConfigChatWeb, cambiarConfigChatWeb } from "@/lib/api-chat-web";
import { usarCarga } from "./usar-carga";

const MENSAJE_CARGA = "No se pudo leer la configuración del chat web.";
const CONFIRMAR_PRENDER = "¿Prender el chat web? Las consultas nuevas por WhatsApp pasan a la web.";
const CONFIRMAR_APAGAR = "¿Apagar el chat web? José vuelve a contestar todo por WhatsApp.";

// Los dos interruptores se aplican al instante: cada cambio hace el PUT y vuelve a leer la configuración.
// Mientras se guarda se ignoran los cambios (no se deshabilita nada, se perdería el foco).
export function usarChatWeb() {
  const { datos: config, setDatos, cargando, errorCarga, reintentar } = usarCarga(obtenerConfigChatWeb, MENSAJE_CARGA);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  async function cambiar(cambios) {
    if (guardando) return;
    setGuardando(true);
    setError(null);
    try {
      await cambiarConfigChatWeb(cambios);
      try {
        setDatos(await obtenerConfigChatWeb());
      } catch (err) {
        setError(err.message || MENSAJE_CARGA);
      }
    } catch (err) {
      setError(err.message || "No se pudo guardar el cambio.");
    } finally {
      setGuardando(false);
    }
  }

  function cambiarTunel(valor) {
    if (guardando || !window.confirm(valor ? CONFIRMAR_PRENDER : CONFIRMAR_APAGAR)) return;
    cambiar({ chatWebActivo: valor });
  }

  const cambiarWhatsappSoloBot = (valor) => cambiar({ whatsappSoloBot: valor });

  return { config, cargando, errorCarga, reintentar, guardando, error, cambiarTunel, cambiarWhatsappSoloBot };
}
