import { Alert, AlertDescription } from "@/components/interfaz/alerta";
import { Boton } from "@/components/interfaz/boton";

export const ID_FORMULARIO = "configuracion-formulario";
export const ID_TITULO_PARTE = "configuracion-titulo-parte";
export const idDelIndice = (parte) => `configuracion-indice-${parte}`;

// Prendido en verde; apagado, pista clara y perilla blanca para que se distinga sobre el fondo.
export const CLASE_INTERRUPTOR =
  "data-[state=checked]:bg-success data-[state=unchecked]:bg-foreground/20 [&>span[data-state=unchecked]]:bg-foreground";

// Fila de un interruptor: el texto a la izquierda y un filo entre una y otra.
export const CLASE_FILA = "flex items-center justify-between gap-4 border-t border-border py-3";

// Campos con relleno, como los demás formularios del panel. El foco lo siguen marcando las clases de cada campo.
export const CLASE_CAMPO = "border-border bg-input";

// Error de una carga propia de la parte: dice qué pasó y deja volver a pedir los datos.
export function ErrorDeCarga({ mensaje, onReintentar }) {
  return (
    <Alert variant="destructive">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span>{mensaje}</span>
        <Boton type="button" variant="outline" size="sm" onClick={onReintentar}>
          Reintentar
        </Boton>
      </AlertDescription>
    </Alert>
  );
}
