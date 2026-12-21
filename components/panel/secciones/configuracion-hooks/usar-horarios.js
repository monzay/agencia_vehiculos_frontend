import { guardarHorarios } from "@/lib/api";
import { aFormulario, aPayload, apagarCortado, prenderCortado, validarHorarios } from "@/lib/horarios";
import { usarBorrador } from "./usar-borrador";
import { usarGuardado } from "./usar-guardado";

export function usarHorarios(horarios, onHorarios) {
  const { borrador: mapa, original, cambiar, reemplazar, descartar: volver } = usarBorrador(horarios, aFormulario);
  const { guardando, error, ok, reiniciar, quitarOk, ejecutar } = usarGuardado();

  const sucio = JSON.stringify(mapa) !== JSON.stringify(original);

  const cambiarCampo = (dia, campo, valor) => {
    cambiar((m) => ({ ...m, [dia]: { ...m[dia], [campo]: valor } }));
    quitarOk();
  };

  const cambiarCortado = (dia, prendido) => {
    cambiar((m) => ({ ...m, [dia]: prendido ? prenderCortado(m[dia]) : apagarCortado(m[dia]) }));
    quitarOk();
  };

  const descartar = () => {
    volver();
    reiniciar();
  };

  const guardar = () =>
    ejecutar({
      problema: validarHorarios(mapa),
      mensajeError: "No se pudieron guardar los horarios.",
      enviar: async () => {
        const guardados = await guardarHorarios(aPayload(mapa));
        reemplazar(aFormulario(guardados));
        onHorarios?.(guardados);
      },
    });

  return { mapa, cambiarCampo, cambiarCortado, sucio, guardando, error, ok, guardar, descartar };
}
