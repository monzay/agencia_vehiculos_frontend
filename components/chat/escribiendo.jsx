import { Cola } from "./cola";

const RETRASOS_MS = [0, 150, 300];

/** Burbuja de José con tres puntos que rebotan. Va fuera del `role="log"`; el aviso para lectores de pantalla es aparte. */
export function Escribiendo() {
  return (
    <div className="relative mt-2 flex w-fit items-center gap-1 rounded-2xl rounded-tl-none bg-[#242626] px-3 py-3.5">
      <Cola esCliente={false} />
      <span role="status" aria-live="polite" className="sr-only">José está escribiendo</span>
      {RETRASOS_MS.map((retraso) => (
        <span key={retraso} aria-hidden="true" style={{ animationDelay: `${retraso}ms` }} className="size-[7px] animate-bounce rounded-full bg-white/60 motion-reduce:animate-none" />
      ))}
    </div>
  );
}
