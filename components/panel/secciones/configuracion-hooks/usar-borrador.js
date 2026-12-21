import { useState } from "react";
import { reconciliar } from "@/lib/configuracion-indice";

// Borrador editable de un dato que viene del panel. Si el dato cambia arriba, el borrador con
// cambios se conserva y el que no los tiene toma lo nuevo (se compara durante el render).
export function usarBorrador(fuente, aFormulario) {
  const [estado, setEstado] = useState(() => ({ fuente, borrador: aFormulario(fuente) }));
  const original = aFormulario(fuente);
  let borrador = estado.borrador;

  if (estado.fuente !== fuente) {
    borrador = reconciliar({ borrador, anterior: aFormulario(estado.fuente), nuevo: original });
    setEstado({ fuente, borrador });
  }

  const cambiar = (transformar) => setEstado((e) => ({ ...e, borrador: transformar(e.borrador) }));
  const reemplazar = (nuevo) => setEstado((e) => ({ ...e, borrador: nuevo }));
  const descartar = () => reemplazar(original);

  return { borrador, original, cambiar, reemplazar, descartar };
}
