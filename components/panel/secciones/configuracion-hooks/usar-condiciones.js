import { useState } from "react";
import { obtenerCondicionesVenta, guardarCondicionesVenta } from "@/lib/api";
import { armarEnvio, cambiarGarantia, hayCambios, validarCondiciones } from "@/lib/condiciones-venta";
import { usarCarga } from "./usar-carga";
import { usarGuardado } from "./usar-guardado";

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

// Las 16 claves se guardan juntas. `edicion` es null mientras no se escribió nada.
export function usarCondiciones() {
  const { datos: original, setDatos, cargando, errorCarga, reintentar } = usarCarga(obtenerCondicionesVenta, MENSAJE_CARGA);
  const [edicion, setEdicion] = useState(null);
  const { guardando, error, ok, setError, reiniciar, ejecutar } = usarGuardado();

  const estado = edicion ?? original ?? VACIO;
  const sucio = Boolean(edicion && original && hayCambios(original, edicion));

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

  return { estado, cambiar, cambiarOpcionGarantia, setError, cargando, errorCarga, reintentar, sucio, guardando, error, ok, guardar, descartar };
}
