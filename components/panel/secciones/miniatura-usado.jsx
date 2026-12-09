"use client";

import { useState } from "react";

// Miniatura de una foto del usado; al tocarla se abre en grande en otra pestaña.
// Si la URL firmada venció (o no carga) se muestra un recuadro neutro del mismo tamaño.
export function MiniaturaUsado({ url, n }) {
  const [fallo, setFallo] = useState(false);
  if (fallo) {
    return (
      <span className="flex h-16 w-16 items-center justify-center rounded-md border border-border bg-secondary/40 text-[10px] text-muted-foreground text-center">
        Foto {n} no disponible
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" title={`Ver la foto del usado ${n} en grande`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={`Foto del usado ${n}`}
        loading="lazy"
        onError={() => setFallo(true)}
        className="h-16 w-16 rounded-md border border-border object-cover"
      />
    </a>
  );
}
