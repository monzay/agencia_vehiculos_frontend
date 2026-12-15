"use client";
import { useEffect, useRef, useState } from "react";

// Una línea invisible a media pantalla: la sección que la cruza pone el fondo.
// Sirve igual al bajar, al subir, al saltar por ancla y al recargar a mitad de
// página, porque el observador avisa el estado inicial de cada sección.
const LINEA_MEDIA_PANTALLA = "-50% 0px -50% 0px";

function FondoCambiante({ className, children }) {
  const [fondo, setFondo] = useState("vino");
  const referencia = useRef(null);

  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) => {
        const cruzada = entradas.filter((entrada) => entrada.isIntersecting).at(-1);
        if (cruzada) setFondo(cruzada.target.dataset.fondo);
      },
      { rootMargin: LINEA_MEDIA_PANTALLA },
    );
    referencia.current.querySelectorAll("section[data-fondo]").forEach((seccion) => observador.observe(seccion));
    return () => observador.disconnect();
  }, []);

  return (
    <main ref={referencia} data-fondo={fondo} className={className}>
      {children}
    </main>
  );
}

export { FondoCambiante };
