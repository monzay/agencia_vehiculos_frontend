// Cuatro bloques de color de distinto ancho (7/5/5/7 doceavos desde lg). El
// color de cada bloque va en su clase porque los tonos viven en .portada-roja
// (globals.css). La entrada animada es CSS puro (.servicio): sin soporte se ve
// todo completo y quieto.
const SERVICIOS = [
  {
    ancho: "lg:col-span-7",
    color: "bg-[var(--rojo-fondo)] text-white",
    titulo: "Vehículos inspeccionados",
    texto: "Cada unidad pasa por revisión mecánica antes de publicarse. Si está en el catálogo, ya la revisamos.",
  },
  {
    ancho: "lg:col-span-5",
    color: "bg-[var(--vivo)] text-[var(--sobre-vivo)]",
    titulo: "Financiación inmediata",
    texto: "Te ofrecemos las mejores financiaciones, con cuotas que te queden cómodas.",
  },
  {
    ancho: "lg:col-span-5",
    color: "bg-[var(--asfalto)] text-white",
    titulo: "Atención personalizada",
    texto: "Un asesor te acompaña desde la primera consulta hasta que te llevás las llaves.",
  },
  {
    ancho: "lg:col-span-7",
    color: "bg-[var(--rojo-fondo)] text-white",
    titulo: "Aceptamos usados",
    texto: "Tu auto o tu moto entran como parte de pago. Los tasamos en el día y sin compromiso.",
  },
];

function SeccionServicios() {
  return (
    <section id="servicios" data-fondo="granate" className="relative py-16 lg:py-24">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <h2 className="font-display">Todo lo que necesitás</h2>

        <ul className="mt-10 grid grid-cols-1 gap-5 lg:mt-12 lg:grid-cols-12">
          {SERVICIOS.map((servicio) => (
            <li
              key={servicio.titulo}
              className={`servicio flex flex-col justify-between gap-10 rounded-[1.4rem] p-7 lg:p-11 ${servicio.ancho} ${servicio.color}`}
            >
              <h3>{servicio.titulo}</h3>
              <p>{servicio.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export { SeccionServicios };
