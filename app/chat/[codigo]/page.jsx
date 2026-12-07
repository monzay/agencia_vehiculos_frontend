"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { baseDelBackend, crearClienteChat } from "@/lib/chat";

// La entrada es un efecto del navegador: cargar la URL desde el servidor (o una vista previa) no reclama el enlace.
export default function PaginaEntrarAlChat() {
  const { codigo } = useParams();
  const router = useRouter();
  const [estado, setEstado] = useState("entrando");

  useEffect(() => {
    let cancelado = false;
    crearClienteChat({ base: baseDelBackend() })
      .entrar(codigo)
      .then(({ estado: respuesta }) => {
        if (cancelado) return;
        if (respuesta === "ok") router.replace("/chat");
        else setEstado(respuesta);
      })
      .catch(() => !cancelado && setEstado("error"));
    return () => {
      cancelado = true;
    };
  }, [codigo, router]);

  const textos = {
    entrando: "Abriendo el chat…",
    verificar: "Para seguir, confirmá los últimos 4 números de tu teléfono.",
    vencido: "Este enlace venció. Escribinos por WhatsApp y te mandamos uno nuevo.",
    error: "No pudimos abrir el chat. Probá de nuevo en un rato.",
  };
  return (
    <main className="flex flex-1 items-center justify-center p-6 text-center">
      <p role="status" className="max-w-xs text-white/80">
        {textos[estado] ?? textos.error}
      </p>
    </main>
  );
}
