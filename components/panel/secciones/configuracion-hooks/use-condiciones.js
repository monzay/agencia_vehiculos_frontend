import { useState } from "react";
import { obtenerCondicionesVenta, guardarCondicionesVenta } from "@/lib/api";
import { armarEnvio, cambiarGarantia, cambiosPorParte, hayCambios, validarCondiciones } from "@/lib/condiciones-venta";
import { useCarga } from "./use-carga";
import { useGuardado } from "./use-guardado";

const MENSAJE_CARGA = "No se pudieron cargar las condiciones de venta.";

const VACIO = {
  trabajaBancos: null,
  bancos: [],
  trabajaFinancieras: null,
  financieras: [],
  tiposCuota: null,
  garantia: null,
  garantiaDetalle: null,
  recibeUsados: null,
  usadosDetalle: null,
  aceptaTarjetas: null,
  tarjetas: [],
  aceptaCheques: null,
  cheques: [],
  aceptaEfectivo: null,
  aceptaTransferencia: null,
  aceptaDolares: null,
};

const SIN_CAMBIOS = { financiacion: false, medios: false, garantia: false };

// Las 16 claves se guardan juntas. `edicion` es null mientras no se escribió nada.
export function useCondiciones() {
  const { datos: original, setDatos, cargando, errorCarga, reintentar } = useCarga(obtenerCondicionesVenta, MENSAJE_CARGA);
  const [edicion, setEdicion] = useState(null);
  const { guardando, error, ok, setError, reiniciar, ejecutar } = useGuardado();

  const estado = edicion ?? original ?? VACIO;
  const sucio = Boolean(edicion && original && hayCambios(original, edicion));
  const cambios = edicion && original ? cambiosPorParte(original, edicion) : SIN_CAMBIOS;

  const editar = (transformar) => {
    setEdicion((e) => transformar(e ?? original ?? VACIO));
    reiniciar();
  };

  const cambiar = (campo, valor) => editar((e) => ({ ...e, [campo]: valor }));
  const cambiarOpcionGarantia = (valor) => editar((e) => cambiarGarantia(original, e, valor));

  const descartar = () => {
    setEdicion(null);
    reiniciar();
  };

  const guardar = () =>
    ejecutar({
      problema: Object.values(validarCondiciones(estado))[0],
      mensajeError: "No se pudieron guardar las condiciones.",
      enviar: async () => {
        setDatos(await guardarCondicionesVenta(armarEnvio(estado)));
        setEdicion(null);
      },
    });

  return { estado, cambiar, cambiarOpcionGarantia, setError, cargando, errorCarga, reintentar, sucio, cambios, guardando, error, ok, guardar, descartar };
}
