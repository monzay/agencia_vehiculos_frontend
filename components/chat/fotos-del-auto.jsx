import { blobPublicoDeEntorno, fotosDeLaBurbuja } from "@/lib/chat";

/** Fotos publicadas de un auto dentro de la burbuja: hasta 4 y el enlace a su ficha. */
export function FotosDelAuto({ fotos }) {
  const vista = fotosDeLaBurbuja(fotos, { blobPublico: blobPublicoDeEntorno() });
  if (!vista || vista.urls.length === 0) return null;
  return (
    <div className="mb-1.5">
      <ul className="grid grid-cols-2 gap-1">
        {vista.urls.map((url) => (
          <li key={url} className="aspect-[4/3] overflow-hidden rounded-md bg-black/30">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="Foto del auto" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
          </li>
        ))}
      </ul>
      {vista.ficha && (
        // <a> común (no next/link): la ficha carga completa, con su propia CSP.
        <a href={vista.ficha} className="mt-1 inline-block rounded text-sm font-medium text-[#6fd3a0] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6fd3a0]">
          {vista.hayMas ? "Ver más fotos en la ficha" : "Ver ficha del auto"}
        </a>
      )}
    </div>
  );
}
