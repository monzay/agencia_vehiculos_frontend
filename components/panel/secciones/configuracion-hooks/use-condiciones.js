import { useState } from "react";
import { obtenerCondicionesVenta, guardarCondicionesVenta } from "@/lib/api";
import { armarEnvio, cambiarGarantia, cambiosPorParte, hayCambios, parteDe, validarCondiciones } from "@/lib/condiciones-venta";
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
const SIN_ESCRIBIR = { bancos: "", financieras: "", tarjetas: "", cheques: "" };

// Las 16 claves se guardan juntas. `edicion` es null mientras no se escribió nada.
export function useCondiciones() {
  const { datos: original, setDatos, cargando, errorCarga, reintentar } = useCarga(obtenerCondicionesVenta, MENSAJE_CARGA);
  const [edicion, setEdicion] = useState(null);
  // Nombres a medio escribir de cada lista: no son un cambio hasta que se agregan.
  const [escritos, setEscritos] = useState(SIN_ESCRIBIR);
  const [parteError, setParteError] = useState(null); // null: el error es de las tres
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

  const escribir = (lista, texto) => setEscritos((e) => ({ ...e, [lista]: texto }));
  const avisar = (mensaje, parte) => {
    setParteError(parte);
    setError(mensaje);
  };

  const descartar = () => {
    setEdicion(null);
    setEscritos(SIN_ESCRIBIR);
    reiniciar();
  };

  const guardar = () => {
    const [campo, problema] = Object.entries(validarCondiciones(estado))[0] ?? [];
    setParteError(parteDe(campo));
    return ejecutar({
      problema,
      mensajeError: "No se pudieron guardar las condiciones.",
      enviar: async () => {
        setDatos(await guardarCondicionesVenta(armarEnvio(estado)));
        setEdicion(null);
      },
    });
  };

  return { estado, cambiar, cambiarOpcionGarantia, escritos, escribir, avisar, parteError, cargando, errorCarga, reintentar, sucio, cambios, guardando, error, ok, guardar, descartar };
}
