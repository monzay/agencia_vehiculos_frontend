"use client";

// Cartel de error de Consultas a pantalla completa: ahí no hay menú ni cabecera, así que trae su propia salida.
export function ConsultasError({ error, onReintentar, onVolver }) {
  return (
    <div className="m-4 bg-destructive/10 border border-destructive/30 rounded-xl p-4 text-sm text-destructive">
      <p>No se pudieron cargar los datos. ¿Está encendida la API? ({error})</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onReintentar} className="rounded-lg bg-destructive px-3 py-1.5 text-destructive-foreground">
          Reintentar
        </button>
        <button type="button" onClick={onVolver} className="rounded-lg border border-destructive/40 px-3 py-1.5">
          Volver
        </button>
      </div>
    </div>
  );
}
