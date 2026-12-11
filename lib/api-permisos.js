// Se une a lib/api.js cuando se resuelvan sus cambios pendientes.
// Sin caché ni localStorage: los permisos se piden de nuevo cada vez.
import { getToken, logout } from "./api";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function llamar(ruta, metodo, cuerpo) {
  const token = getToken();
  const res = await fetch(`${API_URL}${ruta}`, {
    method: metodo,
    cache: "no-store",
    headers: {
      ...(cuerpo === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    if (res.status === 401 && token) logout();
    const error = new Error(json.error || `Error ${res.status} en ${ruta}`);
    error.status = res.status;
    error.codigo = json.codigo;
    throw error;
  }
  return json.data;
}

/** { rol, secciones } de quien tiene la sesión. */
export const obtenerMisPermisos = () => llamar("/api/permisos/mias", "GET");
/** Admin: { [usuarioId]: [secciones] } de todos los asesores. */
export const obtenerSeccionesDeAsesores = () => llamar("/api/permisos/asesores", "GET");
/** Admin: { secciones } de un asesor. */
export const obtenerSeccionesDeAsesor = (usuarioId) => llamar(`/api/permisos/asesores/${encodeURIComponent(usuarioId)}`, "GET");
/** Admin: reemplaza las secciones de un asesor; devuelve { secciones }. */
export const guardarSeccionesDeAsesor = (usuarioId, secciones) =>
  llamar(`/api/permisos/asesores/${encodeURIComponent(usuarioId)}`, "PUT", { secciones });
