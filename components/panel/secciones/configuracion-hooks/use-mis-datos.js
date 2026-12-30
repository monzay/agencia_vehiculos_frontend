import { actualizarMiPerfil } from "@/lib/api";
import { useBorrador } from "./use-borrador";
import { useGuardado } from "./use-guardado";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const aFormulario = (usuario) => ({ nombre: usuario?.nombre || "", email: usuario?.email || "" });

function validar({ nombre, email }) {
  if (!nombre.trim()) return "El nombre es obligatorio.";
  if (!EMAIL_RE.test(email.trim())) return "El email no es válido.";
  return null;
}

export function useMisDatos(usuario, onUsuario) {
  const { borrador, original, cambiar, reemplazar, descartar: volver } = useBorrador(usuario, aFormulario);
  const { guardando, error, ok, reiniciar, quitarOk, ejecutar } = useGuardado();

  const sucio = borrador.nombre.trim() !== original.nombre || borrador.email.trim() !== original.email;

  const cambiarCampo = (clave, valor) => {
    cambiar((f) => ({ ...f, [clave]: valor }));
    quitarOk();
  };

  const descartar = () => {
    volver();
    reiniciar();
  };

  const guardar = () =>
    ejecutar({
      problema: validar(borrador),
      mensajeError: "No se pudieron guardar los cambios.",
      enviar: async () => {
        const actualizado = await actualizarMiPerfil({ nombre: borrador.nombre.trim(), email: borrador.email.trim() });
        reemplazar(aFormulario(actualizado));
        onUsuario?.(actualizado);
      },
    });

  return { form: borrador, cambiarCampo, sucio, guardando, error, ok, guardar, descartar };
}
