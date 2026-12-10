"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { EnlaceVencido } from "@/components/chat/enlace-vencido";
import { VerificarNumeros } from "@/components/chat/verificar-numeros";
import { baseDelBackend, crearClienteChat } from "@/lib/chat";
import { borrarPendiente, pendienteParaWhatsapp } from "@/lib/consultar-desde-catalogo";
import { urlWhatsAppBotConTexto } from "@/lib/constantes";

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

  // Con el enlace vencido o los 4 números a la vista, un "Consultar" reciente sigue por WhatsApp; si no, se descarta.
  useEffect(() => {
    if (estado !== "vencido" && estado !== "verificar") return;
    const paraWhatsapp = pendienteParaWhatsapp({ sesion: sessionStorage });
    borrarPendiente(sessionStorage);
    if (paraWhatsapp) window.location.assign(urlWhatsAppBotConTexto(paraWhatsapp.texto));
  }, [estado]);

  if (estado === "vencido") return <EnlaceVencido />;
  if (estado === "verificar") return <VerificarNumeros codigo={codigo} alVencer={() => setEstado("vencido")} />;

  const textos = {
    entrando: "Abriendo el chat…",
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
