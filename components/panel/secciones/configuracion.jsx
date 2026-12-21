"use client";

import { TarjetaUbicacion } from "./configuracion-ubicacion";
import { TarjetaHorarios } from "./configuracion-horarios";
import { TarjetaCondiciones } from "./configuracion-condiciones";
import { TarjetaCredito } from "./configuracion-credito";
import { TarjetaChatWeb } from "./configuracion-chat-web";
import { TarjetaMisDatos } from "./configuracion-mis-datos";
import { TarjetaReparto } from "./configuracion-reparto";
import { GrupoConfig } from "./configuracion-ui";
import { usarUbicacion } from "./configuracion-hooks/usar-ubicacion";
import { usarHorarios } from "./configuracion-hooks/usar-horarios";
import { usarCondiciones } from "./configuracion-hooks/usar-condiciones";
import { usarCredito } from "./configuracion-hooks/usar-credito";
import { usarChatWeb } from "./configuracion-hooks/usar-chat-web";
import { usarReparto } from "./configuracion-hooks/usar-reparto";
import { usarMisDatos } from "./configuracion-hooks/usar-mis-datos";

export function SeccionConfiguracion({ usuario, onUsuario, config, onConfig, ubicacion, onUbicacion, horarios, onHorarios, asesores = [], onRecargar }) {
  const misDatos = usarMisDatos(usuario, onUsuario);
  const temaUbicacion = usarUbicacion(ubicacion, onUbicacion);
  const temaHorarios = usarHorarios(horarios, onHorarios);
  const condiciones = usarCondiciones();
  const reparto = usarReparto({ config, onConfig, asesores, onRecargar });
  const chatWeb = usarChatWeb();
  const credito = usarCredito();

  return (
    <div className="max-w-3xl space-y-8">
      {/* Cuenta */}
      <GrupoConfig titulo="Cuenta" descripcion="Tus datos de acceso al panel.">
        <TarjetaMisDatos tema={misDatos} rol={usuario?.rol} />
      </GrupoConfig>

      {/* La agencia */}
      <GrupoConfig titulo="La agencia" descripcion="Datos que el bot comparte con los clientes.">
        <TarjetaUbicacion tema={temaUbicacion} />
        <TarjetaHorarios tema={temaHorarios} />
        <TarjetaCondiciones tema={condiciones} />
      </GrupoConfig>

      {/* Automatización */}
      <GrupoConfig titulo="Automatización" descripcion="Cómo el bot reparte las consultas entre asesores.">
        <TarjetaReparto tema={reparto} />
      </GrupoConfig>

      {/* Chat web */}
      <GrupoConfig titulo="Chat web" descripcion="El túnel de WhatsApp al chat web y quién puede responder por WhatsApp.">
        <TarjetaChatWeb tema={chatWeb} />
      </GrupoConfig>

      {/* Verificación crediticia */}
      <GrupoConfig titulo="Verificación crediticia" descripcion="Consulta a la Central de Deudores del BCRA para quien financia, con su permiso.">
        <TarjetaCredito tema={credito} />
      </GrupoConfig>
    </div>
  );
}
