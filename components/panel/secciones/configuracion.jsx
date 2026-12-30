"use client";

import { useEffect, useState } from "react";
import { PARTES } from "@/lib/configuracion-indice";
import { IndiceConfiguracion } from "./configuracion-indice";
import { VistaParte } from "./configuracion-parte";
import { barraDeLaParte, contenidoDeLaParte, DESCRIPCIONES } from "./configuracion-partes";
import { lineasDelIndice } from "./configuracion-lineas";
import { ID_TITULO_PARTE, idDelIndice } from "./configuracion-ui";
import { useUbicacion } from "./configuracion-hooks/use-ubicacion";
import { useHorarios } from "./configuracion-hooks/use-horarios";
import { useCondiciones } from "./configuracion-hooks/use-condiciones";
import { useCredito } from "./configuracion-hooks/use-credito";
import { useChatWeb } from "./configuracion-hooks/use-chat-web";
import { useReparto } from "./configuracion-hooks/use-reparto";
import { useMisDatos } from "./configuracion-hooks/use-mis-datos";

const PARTE_INICIAL = "horarios";

// `foco` es el id del elemento que debe recibir el foco tras el último cambio de pantalla.
const INICIO = { parte: PARTE_INICIAL, abierta: false, foco: null };

export function SeccionConfiguracion({ usuario, onUsuario, config, onConfig, ubicacion, onUbicacion, horarios, onHorarios, asesores = [], onRecargar }) {
  const temas = {
    misDatos: useMisDatos(usuario, onUsuario),
    ubicacion: useUbicacion(ubicacion, onUbicacion),
    horarios: useHorarios(horarios, onHorarios),
    condiciones: useCondiciones(),
    reparto: useReparto({ config, onConfig, asesores, onRecargar }),
    chatWeb: useChatWeb(),
    credito: useCredito(),
  };
  const [navegacion, setNavegacion] = useState(INICIO);

  useEffect(() => {
    if (navegacion.foco) document.getElementById(navegacion.foco)?.focus();
  }, [navegacion]);

  const abrir = (parte) => setNavegacion({ parte, abierta: true, foco: ID_TITULO_PARTE });
  const volver = () => setNavegacion((actual) => ({ ...actual, abierta: false, foco: idDelIndice(actual.parte) }));

  const { parte, abierta } = navegacion;
  const { etiqueta } = PARTES.find((p) => p.id === parte);

  return (
    <div className="max-w-6xl scheme-dark lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <IndiceConfiguracion
        lineas={lineasDelIndice({ temas, usuario })}
        elegida={parte}
        onElegir={abrir}
        className={abierta ? "max-lg:hidden" : undefined}
      />
      <VistaParte
        etiqueta={etiqueta}
        descripcion={DESCRIPCIONES[parte]}
        onVolver={volver}
        barra={barraDeLaParte(parte, temas)}
        className={abierta ? undefined : "max-lg:hidden"}
      >
        {contenidoDeLaParte(parte, { temas, usuario })}
      </VistaParte>
    </div>
  );
}
