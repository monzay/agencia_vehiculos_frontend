import { useState } from "react";
import { guardarUbicacion } from "@/lib/api";
import { usarBorrador } from "./usar-borrador";
import { usarGuardado } from "./usar-guardado";

const VACIA = { nombre: "", direccion: "", mapsUrl: "", latitud: "", longitud: "" };

// Los inputs son texto: se guardan como string y el backend los convierte.
const aFormulario = (u) =>
  u
    ? {
        nombre: u.nombre ?? "",
        direccion: u.direccion ?? "",
        mapsUrl: u.mapsUrl ?? "",
        latitud: u.latitud != null ? String(u.latitud) : "",
        longitud: u.longitud != null ? String(u.longitud) : "",
      }
    : VACIA;

// Solo lo que se puede saber sin consultar al backend. El link se valida allá,
// que es donde vive el parser: duplicarlo acá sería tener dos verdades.
function validar({ nombre, direccion, latitud, longitud }) {
  if (!nombre.trim()) return "El nombre de la agencia es obligatorio.";
  if (!direccion.trim()) return "La dirección es obligatoria.";

  const lat = latitud.trim();
  const lng = longitud.trim();
  if (!lat !== !lng) return "Cargá latitud y longitud juntas, o ninguna de las dos.";
  if (lat) {
    if (!Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90) return "La latitud debe estar entre -90 y 90.";
    if (!Number.isFinite(Number(lng)) || Math.abs(Number(lng)) > 180) return "La longitud debe estar entre -180 y 180.";
  }
  return null;
}

export function usarUbicacion(ubicacion, onUbicacion) {
  const { borrador, original, cambiar, reemplazar, descartar: volver } = usarBorrador(ubicacion, aFormulario);
  const { guardando, error, ok, reiniciar, quitarOk, ejecutar } = usarGuardado();
  const [manual, setManual] = useState(false); // coordenadas a mano (poco común)

  const sucio = JSON.stringify(borrador) !== JSON.stringify(original);
  const coordsGuardadas = ubicacion?.tieneCoordenadas ? `${ubicacion.latitud}, ${ubicacion.longitud}` : null;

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
      mensajeError: "No se pudo guardar la ubicación.",
      enviar: async () => {
        const guardada = await guardarUbicacion({
          nombre: borrador.nombre.trim(),
          direccion: borrador.direccion.trim(),
          mapsUrl: borrador.mapsUrl.trim() || null,
          // Solo se mandan si el admin las escribió: si no, salen del link.
          latitud: manual ? borrador.latitud.trim() || null : null,
          longitud: manual ? borrador.longitud.trim() || null : null,
        });
        reemplazar(aFormulario(guardada));
        onUbicacion?.(guardada);
      },
    });

  return { form: borrador, cambiarCampo, manual, setManual, coordsGuardadas, sucio, guardando, error, ok, guardar, descartar };
}
