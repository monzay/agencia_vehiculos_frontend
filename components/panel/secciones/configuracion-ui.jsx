import { Alert, AlertDescription } from "@/components/interfaz/alerta";
import { Boton } from "@/components/interfaz/boton";

export const ID_FORMULARIO = "configuracion-formulario";
export const ID_TITULO_PARTE = "configuracion-titulo-parte";
export const idDelIndice = (parte) => `configuracion-indice-${parte}`;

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
