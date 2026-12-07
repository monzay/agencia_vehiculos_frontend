import { TEXTO_SEGUIR, urlParaSeguir } from "@/lib/chat";

export function EnlaceVencido() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
      <p role="status" className="max-w-xs text-white/80">
        Este enlace venció. Escribinos por WhatsApp y te mandamos uno nuevo.
      </p>
      <a
        href={urlParaSeguir()}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full bg-[#25d366] px-6 py-3 text-sm font-semibold text-[#0b2e1a] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {TEXTO_SEGUIR}
      </a>
    </main>
  );
}
