import { useState } from "react";
import { obtenerPrivacidad, publicarPrivacidad } from "@/lib/api";
import { usarCarga } from "./usar-carga";
import { usarGuardado } from "./usar-guardado";

const MENSAJE_CARGA = "No se pudo cargar la política de privacidad.";

// Borrador para arrancar: lo tiene que revisar un abogado antes de publicarlo.
const PLANTILLA = `Política de privacidad de [NOMBRE DE LA AGENCIA]

Quién trata tus datos: [NOMBRE DE LA AGENCIA], [DIRECCIÓN], CUIT [CUIT]. Contacto: [EMAIL].

Para qué: si nos pedís financiar un vehículo y nos das tu autorización, consultamos tu situación en la Central de Deudores del Banco Central de la República Argentina (Fuente: BCRA) con tu CUIL. Lo usamos solo para que un asesor te arme opciones de financiación. No decide por sí solo si se te otorga un crédito: la decisión la toma una persona.

Qué guardamos: tu CUIL, el nombre con que figura en el BCRA y un resumen del resultado (sin el detalle de tus deudas), con la fecha y tu autorización.

Con quién se comparte: la conversación pasa por WhatsApp (Meta) y la atiende una asistente virtual que usa servicios de inteligencia artificial de Anthropic; ambas empresas pueden procesar los datos fuera de la Argentina, solo para prestarnos ese servicio. El resultado de la consulta no se comparte con nadie más.

Tus derechos: podés pedir acceder, corregir o suprimir tus datos, y retirar tu autorización en cualquier momento escribiéndonos a [EMAIL] (Ley 25.326). La Agencia de Acceso a la Información Pública es la autoridad de control.`;

// Los datos a completar de la plantilla, como [NOMBRE DE LA AGENCIA].
const MARCADOR_SIN_COMPLETAR = /\[[A-ZÁÉÍÓÚÑ ]+\]/;

// `edicion` es null mientras no se escribió nada: el texto sale de la política vigente o de la plantilla.
export function usarCredito() {
  const { datos: vigente, setDatos, cargando, errorCarga, reintentar } = usarCarga(obtenerPrivacidad, MENSAJE_CARGA);
  const [edicion, setEdicion] = useState(null);
  const { guardando: publicando, error, ok, reiniciar, ejecutar } = usarGuardado();

  const cargado = !cargando && !errorCarga;
  const base = vigente?.texto ?? PLANTILLA;
  const texto = edicion ?? (cargado ? base : "");
  const sucio = edicion !== null && edicion.trim() !== base;
  const puedePublicar = vigente ? texto.trim() !== vigente.texto : Boolean(texto.trim());

  const cambiarTexto = (nuevo) => setEdicion(nuevo);

  const descartar = () => {
    setEdicion(null);
    reiniciar();
  };

  function problemaDelTexto() {
    if (!texto.trim()) return "El texto es obligatorio.";
    if (MARCADOR_SIN_COMPLETAR.test(texto)) return "Completá los datos entre corchetes antes de publicar.";
    return null;
  }

  const publicar = () =>
    ejecutar({
      problema: problemaDelTexto(),
      mensajeError: "No se pudo publicar la política.",
      enviar: async () => {
        setDatos(await publicarPrivacidad(texto));
        setEdicion(null);
      },
    });

  return { vigente, texto, cambiarTexto, cargando, errorCarga, reintentar, sucio, puedePublicar, publicando, error, ok, publicar, descartar };
}
