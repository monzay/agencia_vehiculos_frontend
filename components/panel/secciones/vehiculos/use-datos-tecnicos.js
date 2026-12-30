"use client";

import { useEffect, useRef, useState } from "react";
import { obtenerDatosTecnicos, buscarDatosTecnicos, guardarDatosTecnicos } from "@/lib/api";
import {
  claveVehiculo,
  estadoInicial,
  conGuardado,
  conBusqueda,
  conCambio,
  sinLoDelBoton,
  hayQueRevisar,
  hayQueGuardar,
} from "./datos-tecnicos-estado";

// `fetch` lanza TypeError si no llega al servidor: su mensaje no le dice nada a nadie.
const mensajeDe = (err) => (err instanceof TypeError ? "No se pudo conectar con el servidor." : err.message);

// Lo guardado se pide una sola vez, para el vehículo con el que se abrió el formulario.
function useCarga(inicio, setEstado) {
  const [carga, setCarga] = useState(inicio.ref === null ? "lista" : "cargando");

  useEffect(() => {
    if (inicio.ref === null) return;
    let vigente = true;
    obtenerDatosTecnicos(inicio.ref)
      .then((data) => {
        if (!vigente) return;
        if (!data?.datos) return setCarga("fallo");
        setEstado((estado) => conGuardado(estado, data, inicio.clave));
        setCarga("lista");
      })
      .catch(() => vigente && setCarga("fallo"));
    return () => {
      vigente = false;
    };
  }, [inicio, setEstado]);

  return carga;
}

// La búsqueda se cancela si cambia el vehículo o se cierra el formulario.
function useBusqueda(vehiculo, clave, setEstado) {
  const controlador = useRef(null);
  const [buscando, setBuscando] = useState(false);
  const [fallo, setFallo] = useState(null);
  const [buscado, setBuscado] = useState(null); // vehículo de la última búsqueda que terminó bien

  useEffect(() => () => controlador.current?.abort(), [clave]);

  async function buscar() {
    const propio = new AbortController();
    controlador.current = propio;
    setBuscando(true);
    setFallo(null);
    setBuscado(null);
    const { marca, modelo, version, anio } = vehiculo;
    try {
      const propuesta = await buscarDatosTecnicos({ marca, modelo, version, anio }, propio.signal);
      if (propio.signal.aborted) return;
      if (!propuesta) throw new Error("No se pudo buscar en internet.");
      setEstado((estado) => conBusqueda(estado, propuesta, clave));
      setBuscado(clave);
    } catch (err) {
      if (!propio.signal.aborted) setFallo({ clave, mensaje: mensajeDe(err) });
    } finally {
      if (controlador.current === propio) setBuscando(false);
    }
  }

  return { buscar, buscando, terminada: buscado === clave, error: fallo?.clave === clave ? fallo.mensaje : null };
}

export function useDatosTecnicos(vehiculo, refVehiculo) {
  const clave = claveVehiculo(vehiculo);
  const [inicio] = useState(() => ({ ref: refVehiculo, clave }));
  const [estado, setEstado] = useState(estadoInicial);
  const carga = useCarga(inicio, setEstado);
  const busqueda = useBusqueda(vehiculo, clave, setEstado);

  const alDia = sinLoDelBoton(estado, clave);
  if (alDia !== estado) setEstado(alDia);

  // Devuelve el aviso para el formulario si no se pudo; `null` si no hubo problema.
  async function guardar(ref) {
    if (carga === "cargando") {
      return 'El vehículo se guardó, pero sus datos técnicos todavía se estaban cargando. Probá de nuevo con "Guardar cambios".';
    }
    if (carga !== "lista" || !hayQueGuardar(alDia, clave)) return null;
    try {
      await guardarDatosTecnicos(ref, alDia.valores);
      return null;
    } catch (err) {
      return `El vehículo se guardó, pero sus datos técnicos no: ${mensajeDe(err)} Probá de nuevo con "Guardar cambios" o cerrá para dejarlo sin esos datos.`;
    }
  }

  return {
    ...busqueda,
    carga,
    valores: alDia.valores,
    notas: alDia.notas,
    revisar: hayQueRevisar(alDia, clave),
    cambiar: (campo, valor) => setEstado((actual) => conCambio(actual, campo, valor)),
    guardar,
  };
}
