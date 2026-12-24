import { guardarHorarios } from "@/lib/api";
import { aFormulario, aPayload, apagarCortado, copiarLunes, prenderCortado, validarHorarios } from "@/lib/horarios";
import { useBorrador } from "./use-borrador";
import { useGuardado } from "./use-guardado";

export function useHorarios(horarios, onHorarios) {
  const { borrador: mapa, original, cambiar, reemplazar, descartar: volver } = useBorrador(horarios, aFormulario);
  const { guardando, error, ok, reiniciar, quitarOk, ejecutar } = useGuardado();

  const sucio = JSON.stringify(mapa) !== JSON.stringify(original);

  const cambiarCampo = (dia, campo, valor) => {
    cambiar((m) => ({ ...m, [dia]: { ...m[dia], [campo]: valor } }));
    quitarOk();
  };

  const cambiarCortado = (dia, prendido) => {
    cambiar((m) => ({ ...m, [dia]: prendido ? prenderCortado(m[dia]) : apagarCortado(m[dia]) }));
    quitarOk();
  };

  const copiarElLunes = () => {
    cambiar(copiarLunes);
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

  return { mapa, cambiarCampo, cambiarCortado, copiarElLunes, sucio, guardando, error, ok, guardar, descartar };
}
