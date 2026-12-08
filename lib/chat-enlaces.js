const CANDIDATA = /https?:\/\/[^\s<>"]+/g;
const PUNTUACION_FINAL = /[.,)!?:;]+$/;
const RUTA_DEL_CATALOGO = /^\/catalogo(\/\d+)?\/?$/;

/** El host (con puerto) de `sitio`, solo si es una URL http/https válida. */
function hostDelSitio(sitio) {
  if (!sitio) return null;
  try {
    const url = new URL(sitio);
    return url.protocol === "http:" || url.protocol === "https:" ? url.host : null;
  } catch {
    return null;
  }
}

/** El `href` relativo si la dirección es del catálogo de la agencia; si no, null. */
function hrefDelCatalogo(direccion, hostsPermitidos) {
  let url;
  try {
    url = new URL(direccion);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!hostsPermitidos.includes(url.host)) return null;
  if (!RUTA_DEL_CATALOGO.test(url.pathname)) return null;
  return url.pathname.replace(/\/$/, "");
}

/**
 * Parte el texto de un mensaje en texto y enlaces al catálogo de la agencia.
 * @param {string} texto
 * @param {{ hostDeLaPagina: string, sitio?: string }} opciones  // sitio = NEXT_PUBLIC_SITE_URL
 * @returns {Array<{ tipo: "texto", texto: string } | { tipo: "enlace", texto: string, href: string }>}
 */
export function partesDelTexto(texto, { hostDeLaPagina, sitio } = {}) {
  if (!texto) return [];
  const hostsPermitidos = [hostDeLaPagina, hostDelSitio(sitio)].filter(Boolean);
  const partes = [];
  let pendiente = "";
  let desde = 0;

  const sumarTexto = (fragmento) => {
    pendiente += fragmento;
  };
  const cerrarTexto = () => {
    if (pendiente) partes.push({ tipo: "texto", texto: pendiente });
    pendiente = "";
  };

  for (const coincidencia of texto.matchAll(CANDIDATA)) {
    const candidata = coincidencia[0];
    const direccion = candidata.replace(PUNTUACION_FINAL, "");
    const href = hrefDelCatalogo(direccion, hostsPermitidos);
    sumarTexto(texto.slice(desde, coincidencia.index));
    desde = coincidencia.index + candidata.length;
    if (href === null) {
      sumarTexto(candidata);
      continue;
    }
    cerrarTexto();
    partes.push({ tipo: "enlace", texto: direccion, href });
    sumarTexto(candidata.slice(direccion.length));
  }
  sumarTexto(texto.slice(desde));
  cerrarTexto();
  return partes;
}
