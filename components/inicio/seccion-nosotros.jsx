"use client";
import { usarEnVista } from "@/hooks/usar-en-vista";

// Sin banda propia: el fondo rojo lo pone el <main> de la portada (data-fondo),
// y el texto va con los tokens normales, que ahí son claros.

// Registro cercano: quién atiende, qué se revisa y cómo se paga. Nada acá
// afirma más de lo que ya declara la sección de Servicios —revisión previa,
// financiación, toma de usados—; si algo de eso cambia, cambia acá.
const PARRAFOS = [
  "En Ortega Automotores te atiende una familia de Jujuy. Tenemos salón de ventas en San Salvador, con autos, camionetas y motos, 0 km y usados.",
  "Revisamos cada vehículo antes de publicarlo. Si necesitás financiar, buscamos con vos una cuota que te quede cómoda; y si tenés un usado, lo tomamos como parte de pago.",
  "Queremos que compres con tranquilidad: antes de firmar sabés cómo está el vehículo, cuánto sale y cómo lo pagás.",
];

function SeccionNosotros() {
  const { ref, estaVisible } = usarEnVista();

  return (
    <section id="nosotros" data-fondo="rojo" className="relative">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12 py-20 lg:py-28">
        <div
          ref={ref}
          className={`grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 transition-all duration-1000 ${
            estaVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-3 font-mono text-xs tracking-[0.22em] uppercase text-muted-foreground">
              <span className="w-8 h-px bg-brand" />
              Quiénes somos
            </span>

            <h2 className="mt-8 font-display text-4xl md:text-5xl lg:text-6xl tracking-tight leading-[1.05] text-balance">
              Una familia jujeña
              <br />
              que te acompaña.
            </h2>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-end">
            <div className="flex max-w-lg flex-col gap-6">
              {PARRAFOS.map((parrafo) => (
                <p key={parrafo} className="text-base leading-[1.75] text-muted-foreground">
                  {parrafo}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export { SeccionNosotros };
