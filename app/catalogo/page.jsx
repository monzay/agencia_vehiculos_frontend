import { Navegacion } from "@/components/inicio/navegacion";
import { SeccionPie } from "@/components/inicio/seccion-pie";
import { BotonWhatsApp } from "@/components/inicio/boton-whatsapp";
import { clasesFuentesPortada } from "@/lib/fuentes-portada";
import { ContenidoCatalogo } from "@/components/catalogo/contenido-catalogo";

const metadata = {
  title: "Catálogo de Vehículos | Ortega Automotores",
  description:
    "Explorá nuestro catálogo completo de vehículos nuevos y usados. Todos verificados y con garantía.",
};

function PaginaCatalogo() {
  return (
    // Misma dirección que la portada (`portada-roja`, fuentes Barlow): pasar de
    // una a otra no se siente como cambiar de sitio. El fondo recorre los rojos
    // con el scroll (`fondo-corrido`), porque acá hay una sola sección.
    <main data-fondo="bordo" className={`inicio portada-roja fondo-corrido ${clasesFuentesPortada} relative min-h-screen overflow-x-clip noise-overlay`}>
      <Navegacion />
      <ContenidoCatalogo />
      <SeccionPie />
      <BotonWhatsApp />
    </main>
  );
}

export { PaginaCatalogo as default, metadata };
