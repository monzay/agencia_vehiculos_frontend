import { Navegacion } from "@/components/inicio/navegacion";
import { SeccionPie } from "@/components/inicio/seccion-pie";
import { BotonWhatsApp } from "@/components/inicio/boton-whatsapp";
import { clasesFuentesPortada } from "@/lib/fuentes-portada";
import { DetalleVehiculo } from "@/components/catalogo/detalle-vehiculo";
import { origenDeLaVisita } from "@/lib/qr";

const metadata = {
  title: "Detalle del vehículo | Ortega Automotores",
  description:
    "Ficha completa del vehículo: fotos, ficha técnica, precio y beneficios vigentes.",
};

async function PaginaDetalleVehiculo({ params, searchParams }) {
  const { ref } = await params;
  const sp = await searchParams;
  return (
    // Misma dirección que la portada y el listado (ver /catalogo).
    <main data-fondo="bordo" className={`inicio portada-roja fondo-corrido ${clasesFuentesPortada} relative min-h-screen overflow-x-clip noise-overlay`}>
      <Navegacion />
      <DetalleVehiculo refVehiculo={ref} origen={origenDeLaVisita(sp?.origen)} />
      <SeccionPie />
      <BotonWhatsApp />
    </main>
  );
}

export { PaginaDetalleVehiculo as default, metadata };
