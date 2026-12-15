"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Boton } from "@/components/interfaz/boton";
import { ArrowRight, Car } from "lucide-react";

// La palabra rota cada 2.5s y cada letra entra con su propio retardo: el
// movimiento está en una sola palabra para que el resto del titular quede quieto.
const PALABRAS = ["soñaste", "buscabas", "merecés", "esperabas"];
const ROTACION_MS = 2500;

// Parallax: la foto baja al 35% de la velocidad del scroll, así que "se queda
// atrás" mientras el titular se va. La capa ocupa justo el bloque de la foto:
// al bajar deja un hueco arriba de 0,35 del scroll. Desde lg ese borde siempre
// queda por encima de la pantalla (el scroll ya subió la sección más que eso);
// en mobile el bloque empieza bajo la barra y el hueco se ve, por eso es claro.
const FACTOR_PARALLAX = 0.35;

function useParallax() {
  const [desplazamiento, setDesplazamiento] = useState(0);

  useEffect(() => {
    // Sin movimiento si el sistema lo pide: acá no alcanza con acortar la
    // transición, hay que no mover la foto en absoluto.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let pedido = null;
    const alScrollear = () => {
      if (pedido !== null) return;
      // rAF: el scroll dispara mucho más seguido de lo que el navegador pinta.
      pedido = requestAnimationFrame(() => {
        setDesplazamiento(window.scrollY * FACTOR_PARALLAX);
        pedido = null;
      });
    };

    alScrollear();
    window.addEventListener("scroll", alScrollear, { passive: true });
    return () => {
      window.removeEventListener("scroll", alScrollear);
      if (pedido !== null) cancelAnimationFrame(pedido);
    };
  }, []);

  return desplazamiento;
}

function SeccionHeroe() {
  const [estaVisible, setEstaVisible] = useState(false);
  const [indice, setIndice] = useState(0);
  const desplazamiento = useParallax();

  useEffect(() => {
    setEstaVisible(true);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setIndice((prev) => (prev + 1) % PALABRAS.length), ROTACION_MS);
    return () => clearInterval(id);
  }, []);

  const entrada = (oculto, retardo = "") =>
    `transition-all duration-700 ${retardo} ${estaVisible ? "opacity-100 translate-y-0" : `opacity-0 ${oculto}`}`;

  return (
    <section className="relative flex min-h-svh flex-col overflow-hidden bg-[var(--tinta)] text-white lg:min-h-[max(100svh,38rem)]">
      {/* El logo de la pared termina cerca del 35% del alto de la foto, así que el
          texto no va encima: desde lg queda a media altura, por debajo del logo.
          En mobile la foto es un bloque arriba y el texto sigue debajo; desde lg
          la foto cubre toda la sección. En mobile el bloque crece para llenar el
          alto libre; el tope de 150vw evita que, en celulares muy altos y
          angostos, object-cover agrande la foto hasta cortar el logo. */}
      {/* Mobile: la foto empieza debajo de la barra fija. Sobre la pared oscura
          el nombre de la marca no llega a contraste, así que la barra queda
          sobre una franja clara. */}
      <div className="h-16 shrink-0 bg-[var(--piso)] sm:h-20 lg:hidden" aria-hidden="true" />

      <div className="relative min-h-[40svh] max-h-[150vw] flex-1 overflow-hidden bg-[var(--piso)] lg:absolute lg:inset-0 lg:max-h-none lg:min-h-0 lg:flex-none">
        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(0, ${desplazamiento}px, 0)` }}
        >
          <Image
            src="/images/showroom-ortega.webp"
            alt="Salón de Ortega Automotores con vehículos en exhibición"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        </div>

        {/* Velos anclados al bloque, no a la capa que se mueve. El de arriba es
            corto para dar lectura a la navegación sin llegar al logo (empieza
            al 16% del alto, por eso no pasa del 15%). En mobile el de abajo funde la foto con el
            fondo oscuro; desde lg lo reemplaza una franja oscura que arranca
            debajo del logo y da contraste parejo al texto a media altura. */}
        <div
          className="absolute inset-x-0 top-0 h-[6%] lg:h-[15%] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to bottom, color-mix(in oklab, var(--piso) 95%, transparent) 60%, transparent 100%)",
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[45%] pointer-events-none lg:hidden"
          style={{
            backgroundImage: [
              "linear-gradient(to top,",
              "var(--tinta) 0%,",
              "color-mix(in oklab, var(--tinta) 90%, transparent) 50%,",
              "color-mix(in oklab, var(--tinta) 60%, transparent) 80%,",
              "transparent 100%)",
            ].join(" "),
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 hidden pointer-events-none lg:block"
          style={{
            backgroundImage: [
              "linear-gradient(to bottom,",
              "transparent 33%,",
              "color-mix(in oklab, var(--tinta) 88%, transparent) 43%,",
              "color-mix(in oklab, var(--tinta) 88%, transparent) 75%,",
              "color-mix(in oklab, var(--tinta) 92%, transparent) 100%)",
            ].join(" "),
          }}
          aria-hidden="true"
        />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[1240px] flex-col gap-5 px-6 pb-[max(2.5rem,9svh)] pt-2 lg:flex-1 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:px-12 lg:pb-10 lg:pt-[calc(12svh+2.5rem)]">
        <div className="min-w-0">
          <div className={`mb-3 lg:mb-5 ${entrada("translate-y-4")}`}>
            <span className="inline-flex items-center gap-3 text-sm lg:text-base font-mono text-white/80">
              <span className="w-6 h-px bg-brand" />
              <span className="w-2 h-2 rounded-full bg-brand" />
              Encontrá tu vehículo perfecto
            </span>
          </div>

          <h1
            className={`text-[clamp(3rem,min(6.4vw,9svh),6rem)] font-display font-black leading-[0.85] tracking-tighter text-white transition-all duration-1000 ${
              estaVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`}
          >
            <span className="block">El auto que</span>
            <span className="relative block text-brand-light overflow-hidden h-[1.1em]">
              <span key={indice} className="absolute inset-0 flex items-center leading-[1.1] animate-word-in">
                {PALABRAS[indice].split("").map((char, i) => (
                  <span
                    key={`${indice}-${i}`}
                    className="inline-block animate-char-in"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    {char}
                  </span>
                ))}
              </span>
            </span>
          </h1>
        </div>

        <div className="flex flex-col gap-5 lg:max-w-sm lg:gap-6">
          <p className={`text-base lg:text-lg text-white/85 leading-relaxed ${entrada("translate-y-4", "delay-200")}`}>
            Autos y motos nuevos y usados. Financiamiento flexible, aceptamos tu vehículo como
            parte de pago.
          </p>

          <div className={`flex flex-row items-center gap-3 lg:gap-4 ${entrada("translate-y-4", "delay-300")}`}>
            <Boton
              size="lg"
              className="bg-brand text-white hover:bg-white hover:text-brand hover:border hover:border-brand px-6 lg:px-8 h-12 lg:h-14 text-sm lg:text-base rounded-full group transition-all duration-300"
              asChild
            >
              <a href="#catalogo">
                Ver catálogo
                <ArrowRight className="w-4 h-4 ml-2 transition-transform group-hover:translate-x-1" />
              </a>
            </Boton>
            <Boton
              size="lg"
              variant="outline"
              className="h-12 lg:h-14 px-6 lg:px-8 text-sm lg:text-base rounded-full border-white bg-transparent text-white hover:bg-white/10 hover:text-white"
              asChild
            >
              <a href="#contacto">
                <Car className="w-4 h-4 mr-2" />
                Contacto
              </a>
            </Boton>
          </div>
        </div>
      </div>
    </section>
  );
}

export { SeccionHeroe };
