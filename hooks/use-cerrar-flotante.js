import { useEffect } from "react";

// Cierra un menú o panel flotante con Escape o al tocar fuera de `ref` (que debe envolver el botón y el panel).
export function useCerrarFlotante(abierto, ref, cerrar) {
  useEffect(() => {
    if (!abierto) return undefined;
    const alTocar = (e) => {
      if (ref.current && !ref.current.contains(e.target)) cerrar();
    };
    const alTecla = (e) => {
      if (e.key === "Escape") cerrar();
    };
    document.addEventListener("pointerdown", alTocar);
    document.addEventListener("keydown", alTecla);
    return () => {
      document.removeEventListener("pointerdown", alTocar);
      document.removeEventListener("keydown", alTecla);
    };
  }, [abierto, ref, cerrar]);
}
