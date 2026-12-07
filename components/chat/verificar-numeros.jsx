"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { baseDelBackend, crearClienteChat, digitosValidos } from "@/lib/chat";

const MENSAJES = {
  no_coincide: "Esos números no coinciden. Probá de nuevo.",
  red: "No pudimos verificar. Probá de nuevo en un rato.",
};

export function VerificarNumeros({ codigo, alVencer }) {
  const router = useRouter();
  const [cliente] = useState(() => crearClienteChat({ base: baseDelBackend() }));
  const [digitos, setDigitos] = useState("");
  const [aviso, setAviso] = useState(null);
  const [esperando, setEsperando] = useState(false);
  const campo = useRef(null);

  async function confirmar(evento) {
    evento.preventDefault();
    if (esperando || !digitosValidos(digitos)) return;
    setEsperando(true);
    setAviso(null);
    try {
      const { estado } = await cliente.verificar(codigo, digitos.replace(/\s+/g, ""));
      if (estado === "ok") return router.replace("/chat");
      if (estado === "vencido") return alVencer();
      setAviso("no_coincide");
    } catch {
      setAviso("red");
    }
    setDigitos("");
    setEsperando(false);
    campo.current?.focus();
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <form onSubmit={confirmar} className="flex w-full max-w-xs flex-col items-center gap-4 text-center">
        <p className="text-white/80">Para seguir, escribí los últimos 4 números de tu teléfono.</p>
        <input
          ref={campo}
          value={digitos}
          onChange={(evento) => setDigitos(evento.target.value)}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          aria-label="Últimos 4 números del teléfono"
          className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-center text-2xl tracking-[0.5em] text-white outline-none focus-visible:border-white/60"
        />
        {aviso && (
          <p role="alert" className="text-sm text-white/80">
            {MENSAJES[aviso]}
          </p>
        )}
        <button
          type="submit"
          disabled={esperando || !digitosValidos(digitos)}
          className="w-full rounded-full bg-[#2f6f4f] px-6 py-3 text-sm font-semibold text-white disabled:opacity-40"
        >
          Confirmar
        </button>
      </form>
    </main>
  );
}
