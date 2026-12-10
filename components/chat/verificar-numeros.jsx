"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { baseDelBackend, crearClienteChat, telefonoValido } from "@/lib/chat";

const MENSAJES = {
  no_coincide: "Esos números no coinciden. Probá de nuevo.",
  red: "No pudimos verificar. Probá de nuevo en un rato.",
};

export function VerificarNumeros({ codigo, alVencer }) {
  const router = useRouter();
  const [cliente] = useState(() => crearClienteChat({ base: baseDelBackend() }));
  const [telefono, setTelefono] = useState("");
  const [aviso, setAviso] = useState(null);
  const [esperando, setEsperando] = useState(false);
  const campo = useRef(null);

  async function confirmar(evento) {
    evento.preventDefault();
    if (esperando || !telefonoValido(telefono)) return;
    setEsperando(true);
    setAviso(null);
    try {
      const { estado } = await cliente.verificar(codigo, telefono);
      if (estado === "ok") return router.replace("/chat");
      if (estado === "vencido") return alVencer();
      setAviso("no_coincide");
    } catch {
      setAviso("red");
    }
    setTelefono("");
    setEsperando(false);
    campo.current?.focus();
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <form onSubmit={confirmar} className="flex w-full max-w-xs flex-col items-center gap-4 text-center">
        <p className="text-white/80">Para entrar, escribí tu número de celular, sin el +54 (por ejemplo, 388 412 3456)</p>
        <input
          ref={campo}
          value={telefono}
          onChange={(evento) => setTelefono(evento.target.value)}
          inputMode="tel"
          autoComplete="tel-national"
          maxLength={20}
          aria-label="Número de celular"
          className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-center text-xl text-white outline-none focus-visible:border-white/60"
        />
        {aviso && (
          <p role="alert" className="text-sm text-white/80">
            {MENSAJES[aviso]}
          </p>
        )}
        <button
          type="submit"
          disabled={esperando || !telefonoValido(telefono)}
          className="w-full rounded-full bg-[#2f6f4f] px-6 py-3 text-sm font-semibold text-white disabled:opacity-40"
        >
          Entrar
        </button>
      </form>
    </main>
  );
}
