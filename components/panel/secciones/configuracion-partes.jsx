import { PARTES } from "@/lib/configuracion-indice";
import { errorVisto } from "@/lib/condiciones-venta";
import { TarjetaUbicacion } from "./configuracion-ubicacion";
import { TarjetaHorarios } from "./configuracion-horarios";
import { TarjetaCondiciones } from "./configuracion-condiciones";
import { TarjetaCredito } from "./configuracion-credito";
import { TarjetaChatWeb } from "./configuracion-chat-web";
import { TarjetaMisDatos } from "./configuracion-mis-datos";
import { TarjetaReparto } from "./configuracion-reparto";
import { BarraGuardado } from "./configuracion-barra";
import { ID_FORMULARIO } from "./configuracion-ui";

const etiquetaDe = (id) => PARTES.find((parte) => parte.id === id).etiqueta;

export const DESCRIPCIONES = {
  ubicacion: "El bot la manda sola al terminar una consulta de vehículo o de venta.",
  horarios:
    "El bot los usa para responder si la agencia está abierta. Apagá el día para marcarlo cerrado; si cierra al mediodía, tocá Agregar corte para cargar la segunda franja.",
  financiacion: "Con quién financia la agencia y con qué cuota. El bot lo usa para responder a los clientes.",
  medios: "Lo que el bot dice que la agencia acepta como forma de pago.",
  garantia: "La garantía de los usados y si la agencia recibe usados como parte de pago.",
  reparto: "Controlá cómo se reparten las consultas entre asesores.",
  "chat-web": "Pasar la charla de los clientes nuevos de WhatsApp a un chat web.",
  credito: "Semáforo de la Central de Deudores del BCRA para el asesor. Es solo informativo: no cambia la temperatura ni descarta consultas.",
  "mis-datos": "Tu nombre y el email con el que entrás al panel.",
};

const CONTENIDOS = {
  ubicacion: ({ temas }) => <TarjetaUbicacion tema={temas.ubicacion} />,
  horarios: ({ temas }) => <TarjetaHorarios tema={temas.horarios} />,
  financiacion: ({ temas }) => <TarjetaCondiciones tema={temas.condiciones} parte="financiacion" />,
  medios: ({ temas }) => <TarjetaCondiciones tema={temas.condiciones} parte="medios" />,
  garantia: ({ temas }) => <TarjetaCondiciones tema={temas.condiciones} parte="garantia" />,
  reparto: ({ temas }) => <TarjetaReparto tema={temas.reparto} />,
  "chat-web": ({ temas }) => <TarjetaChatWeb tema={temas.chatWeb} />,
  credito: ({ temas }) => <TarjetaCredito tema={temas.credito} />,
  "mis-datos": ({ temas, usuario }) => <TarjetaMisDatos tema={temas.misDatos} rol={usuario?.rol} />,
};

// Qué hook guarda cada parte con barra, y qué dice al guardar. Reparto, Chat web y Crédito no tienen barra.
const BARRAS = {
  ubicacion: { tema: "ubicacion", textoOk: "Ubicación actualizada." },
  horarios: { tema: "horarios", textoOk: "Horarios actualizados." },
  financiacion: { tema: "condiciones", textoOk: "Condiciones actualizadas." },
  medios: { tema: "condiciones", textoOk: "Condiciones actualizadas." },
  garantia: { tema: "condiciones", textoOk: "Condiciones actualizadas." },
  "mis-datos": { tema: "misDatos", textoOk: "Datos actualizados." },
};

const PARTES_DE_CONDICIONES = ["financiacion", "medios", "garantia"];

const otrasConCambios = (id, temas) =>
  PARTES_DE_CONDICIONES.includes(id) ? PARTES_DE_CONDICIONES.filter((otra) => otra !== id && temas.condiciones.cambios[otra]).map(etiquetaDe) : [];

export const contenidoDeLaParte = (id, props) => CONTENIDOS[id](props);

export function barraDeLaParte(id, temas) {
  const barra = BARRAS[id];
  if (!barra) return null;
  const { sucio, guardando, error, parteError, ok, descartar } = temas[barra.tema];
  return (
    <BarraGuardado
      formId={ID_FORMULARIO}
      sucio={sucio}
      guardando={guardando}
      error={errorVisto(error, parteError, id, etiquetaDe)}
      ok={ok}
      textoOk={barra.textoOk}
      otras={otrasConCambios(id, temas)}
      onDescartar={descartar}
    />
  );
}
