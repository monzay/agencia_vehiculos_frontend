import Link from "next/link";
import { ChevronLeft, UserRound } from "lucide-react";

export function Cabecera({ escribiendo = false }) {
  return (
    <header className="flex items-center gap-2.5 border-b border-white/10 bg-[#0b0b0b]/85 px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-white backdrop-blur">
      <Link
        href="/catalogo"
        aria-label="Volver al catálogo"
        className="flex h-10 w-12 shrink-0 items-center justify-center rounded-full bg-[#1f2121] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#21c063]"
      >
        <ChevronLeft aria-hidden="true" className="size-6" />
      </Link>
      <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#6a7175] text-white">
        <UserRound className="size-5" />
      </div>
      <div className="min-w-0">
        <h1 className="truncate text-[16px] font-semibold leading-tight">José · Ortega Automotores</h1>
        <p className="text-xs leading-tight text-white/55">{escribiendo ? "escribiendo…" : "en línea"}</p>
      </div>
    </header>
  );
}
