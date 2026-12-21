import { useEffect, useState } from "react";

// Pide sus datos al montarse. `reintentar` limpia el error y vuelve a "cargando" antes de pedir de nuevo.
// `pedir` tiene que ser estable (una función de lib/api, no una creada en el render).
export function usarCarga(pedir, mensajeError) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let montado = true;
    pedir()
      .then((d) => montado && setDatos(d))
      .catch((err) => montado && setErrorCarga(err.message || mensajeError))
      .finally(() => montado && setCargando(false));
    return () => {
      montado = false;
    };
  }, [pedir, mensajeError, intento]);

  const reintentar = () => {
    setErrorCarga(null);
    setCargando(true);
    setIntento((i) => i + 1);
  };

  return { datos, setDatos, cargando, errorCarga, reintentar };
}
