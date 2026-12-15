"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Boton } from "@/components/interfaz/boton";
import { TarjetaVehiculo } from "@/components/inicio/tarjeta-vehiculo";
import { textoDeLaSituacion } from "@/lib/qr";

// Lo que ve quien escanea un auto que la ficha no muestra: señado, en trámite,
// vendido o sin publicar. Nunca muestra el precio del auto pedido: de la
// situación solo se leen estado, marca, modelo, año, foto y parecidos.
function SituacionVehiculo({ situacion }) {
  const { titulo, detalle } = textoDeLaSituacion(situacion?.estado);
  const conAuto = situacion?.estado === "senado" || situacion?.estado === "en_tramite";
  const nombre = conAuto
    ? [situacion.marca, situacion.modelo, situacion.anio].filter(Boolean).join(" ")
    : null;
  const parecidos = situacion?.parecidos ?? [];

  return (
    <div className="py-12 lg:py-20">
      <div className="mx-auto max-w-xl text-center">
        {conAuto && situacion.imagen && (
          <div className="relative mx-auto mb-8 aspect-4/3 w-full overflow-hidden bg-secondary border border-foreground/10">
            <Image
              src={situacion.imagen}
              alt={nombre || "Vehículo"}
              fill
              sizes="(max-width: 640px) 100vw, 576px"
              className="object-cover"
              priority
            />
          </div>
        )}
        <p className="text-4xl lg:text-6xl uppercase font-display tracking-tight mb-3">{titulo}</p>
        {nombre && <p className="text-2xl uppercase font-display text-foreground mb-3">{nombre}</p>}
        {detalle && <p className="text-sm text-muted-foreground mb-8">{detalle}</p>}
      </div>

      {parecidos.length > 0 && (
        <div className="mt-6 lg:mt-10">
          <span className="block mb-6 font-mono text-xs tracking-[0.12em] uppercase text-muted-foreground">
            También te pueden interesar
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {parecidos.map((vehiculo, i) => (
              <TarjetaVehiculo key={vehiculo.id ?? vehiculo.ref} vehicle={vehiculo} index={i} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-10 text-center">
        <Boton
          size="lg"
          className="rounded-full px-8 h-12 text-sm bg-brand text-white hover:bg-white hover:text-brand border-0 hover:border hover:border-brand transition-all duration-300"
          asChild
        >
          <Link href="/catalogo">
            Ver todo el catálogo <ArrowRight className="w-4 h-4 ml-2" />
          </Link>
        </Boton>
      </div>
    </div>
  );
}

export { SituacionVehiculo };
