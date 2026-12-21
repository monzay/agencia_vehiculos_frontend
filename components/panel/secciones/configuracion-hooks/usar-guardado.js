import { useState } from "react";

// Estado común de un guardado: en curso, error y aviso de éxito.
export function usarGuardado() {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(false);

  const reiniciar = () => {
    setError(null);
    setOk(false);
  };

  const quitarOk = () => setOk(false);

  async function ejecutar({ problema, enviar, mensajeError }) {
    reiniciar();
    if (problema) return setError(problema);
    setGuardando(true);
    try {
      await enviar();
      setOk(true);
    } catch (err) {
      setError(err.message || mensajeError);
    } finally {
      setGuardando(false);
    }
  }

  return { guardando, error, ok, setError, reiniciar, quitarOk, ejecutar };
}
