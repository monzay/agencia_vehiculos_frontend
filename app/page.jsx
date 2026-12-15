import { Barlow, Barlow_Condensed } from "next/font/google";
import { FondoCambiante } from "@/components/inicio/fondo-cambiante";
import { Navegacion } from "@/components/inicio/navegacion";
import { SeccionHeroe } from "@/components/inicio/seccion-heroe";
import { SeccionCatalogo } from "@/components/inicio/seccion-catalogo";
import { SeccionServicios } from "@/components/inicio/seccion-servicios";
import { SeccionEntregas } from "@/components/inicio/seccion-entregas";
import { SeccionNosotros } from "@/components/inicio/seccion-nosotros";
import { SeccionComoComprar } from "@/components/inicio/seccion-como-comprar";
import { SeccionPreguntas } from "@/components/inicio/seccion-preguntas";
import { SeccionContacto } from "@/components/inicio/seccion-contacto";
import { SeccionPie } from "@/components/inicio/seccion-pie";
import { BotonWhatsApp } from "@/components/inicio/boton-whatsapp";

// Las fuentes se cargan acá y no en el layout: solo `/` las usa, el catálogo y
// el panel no deben descargarlas.
const barlow = Barlow({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-barlow" });
const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-barlow-condensed",
});

// Orden de lectura: qué vendemos (hero, catálogo) → qué ofrecemos (servicios)
// → prueba social (entregas) → quiénes somos → cómo se compra → objeciones
// (preguntas) → dónde encontrarnos (contacto, pie).
//
// El fondo del <main> pasa de un rojo a otro según la sección que está a media
// pantalla (data-fondo de cada <section>); el pie lleva su propio fondo.
//
// El stock, las fotos de entregas, la dirección y los horarios salen de la API:
// esas secciones se actualizan solas desde el panel, sin tocar código.
export default function Inicio() {
  // overflow-x-clip y no -hidden: `hidden` convierte al main en contenedor de
  // scroll y rompe el `position: sticky` de la foto de Cómo comprar. `clip`
  // recorta igual, sin crear ese contexto.
  return (
    <FondoCambiante
      className={`inicio portada-roja ${barlow.variable} ${barlowCondensed.variable} relative min-h-screen overflow-x-clip noise-overlay`}
    >
      <Navegacion />
      <SeccionHeroe />
      <SeccionCatalogo />
      <SeccionServicios />
      <SeccionEntregas />
      <SeccionNosotros />
      <SeccionComoComprar />
      <SeccionPreguntas />
      <SeccionContacto />
      <SeccionPie />
      <BotonWhatsApp />
    </FondoCambiante>
  );
}
