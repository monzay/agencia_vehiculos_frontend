// Se une a lib/api.js cuando se resuelvan sus cambios pendientes.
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

/** Manda un mensaje desde el panel por el canal elegido; devuelve el `data` completo (con `advertencia` si el aviso falló). */
export const enviarMensajePorCanal = (id, texto, canal) => llamar(`/api/consultas/${id}/mensaje`, "POST", { texto, canal });
export const cortarChatWeb = (id) => llamar(`/api/chat-web/consultas/${id}/cortar`, "POST", {});
export const obtenerConfigChatWeb = () => llamar("/api/chat-web/config", "GET");
export const cambiarConfigChatWeb = (cambios) => llamar("/api/chat-web/config", "PUT", cambios);
