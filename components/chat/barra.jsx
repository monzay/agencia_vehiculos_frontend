"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_BYTES_ARCHIVO, MAX_FOTOS, MAX_SEGUNDOS_AUDIO, TIPOS_DE_AUDIO, TIPOS_DE_FOTO, archivoAEnvio } from "@/lib/chat";

const TIPO_DE_GRABACION = "audio/webm";
const botonRedondo = "flex size-10 shrink-0 items-center justify-center rounded-full text-white/80 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6fd3a0] disabled:opacity-40";

const formatoTiempo = (segundos) => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;

/** Barra de abajo: texto, foto y micrófono. `alEnviar` recibe `{ texto }`, `{ imagenes }` o `{ audio }`. */
export function Barra({ alEnviar }) {
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");
  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const selectorDeFotos = useRef(null);
  const grabacion = useRef(null);

  useEffect(() => () => grabacion.current?.cancelar(), []);

  function enviarTexto(evento) {
    evento.preventDefault();
    const limpio = texto.trim();
    if (!limpio) return;
    setTexto("");
    setAviso("");
    alEnviar({ texto: limpio });
  }

  async function elegirFotos(evento) {
    const archivos = [...evento.target.files].slice(0, MAX_FOTOS);
    evento.target.value = "";
    if (archivos.length === 0) return;
    try {
      const imagenes = await Promise.all(archivos.map((archivo) => archivoAEnvio(archivo, { tipos: TIPOS_DE_FOTO, maxBytes: MAX_BYTES_ARCHIVO })));
      setAviso("");
      alEnviar({ imagenes });
    } catch (error) {
      setAviso(error.message);
    }
  }

  async function empezarAGrabar() {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setAviso("Tu navegador no permite grabar audio. Podés escribir o mandar una foto.");
      return;
    }
    let flujo;
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setAviso("Para mandar audios hay que permitir el micrófono. Podés seguir escribiendo.");
      return;
    }
    const grabador = new MediaRecorder(flujo, MediaRecorder.isTypeSupported?.(TIPO_DE_GRABACION) ? { mimeType: TIPO_DE_GRABACION } : undefined);
    const trozos = [];
    let descartar = false;
    let cuenta = 0;
    const reloj = setInterval(() => {
      cuenta += 1;
      setSegundos(cuenta);
      if (cuenta >= MAX_SEGUNDOS_AUDIO) grabador.stop();
    }, 1000);
    grabador.ondataavailable = (evento) => trozos.push(evento.data);
    grabador.onstop = async () => {
      clearInterval(reloj);
      flujo.getTracks().forEach((pista) => pista.stop());
      grabacion.current = null;
      setGrabando(false);
      setSegundos(0);
      if (descartar) return;
      const tipo = (grabador.mimeType || TIPO_DE_GRABACION).split(";")[0];
      const blob = new Blob(trozos, { type: tipo });
      try {
        const audio = await archivoAEnvio({ type: tipo, size: blob.size, arrayBuffer: () => blob.arrayBuffer() }, { tipos: TIPOS_DE_AUDIO, maxBytes: MAX_BYTES_ARCHIVO });
        setAviso("");
        alEnviar({ audio });
      } catch (error) {
        setAviso(error.message);
      }
    };
    grabacion.current = {
      detener: () => grabador.stop(),
      cancelar: () => {
        descartar = true;
        if (grabador.state !== "inactive") grabador.stop();
      },
    };
    grabador.start();
    setAviso("");
    setGrabando(true);
  }

  if (grabando) {
    return (
      <div className="flex items-center gap-2 border-t border-white/10 bg-[#1c1c1e] px-3 py-2 text-white">
        <button type="button" aria-label="Cancelar grabación" onClick={() => grabacion.current?.cancelar()} className={botonRedondo}>
          ✕
        </button>
        <p role="status" className="flex-1 text-sm">
          <span aria-hidden="true" className="mr-2 inline-block size-2 animate-pulse rounded-full bg-red-500" />
          Grabando {formatoTiempo(segundos)}
        </p>
        <button type="button" aria-label="Detener y enviar audio" onClick={() => grabacion.current?.detener()} className="flex size-10 items-center justify-center rounded-full bg-[#1d5a3c] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6fd3a0]">
          ➤
        </button>
      </div>
    );
  }

  const hayTexto = texto.trim().length > 0;
  return (
    <div className="border-t border-white/10 bg-[#1c1c1e] px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      {aviso && (
        <p role="alert" className="mb-2 rounded-md bg-red-950/60 px-3 py-1.5 text-sm text-red-200">
          {aviso}
        </p>
      )}
      <form onSubmit={enviarTexto} className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-full bg-[#2c2c2e] pl-4 pr-1">
          <input
            type="text"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            maxLength={4096}
            placeholder="Escribí un mensaje"
            aria-label="Mensaje"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] text-white placeholder:text-white/40 focus:outline-none"
          />
          <button type="button" aria-label="Enviar foto" onClick={() => selectorDeFotos.current?.click()} className={botonRedondo}>
            📷
          </button>
          <input ref={selectorDeFotos} type="file" accept={TIPOS_DE_FOTO.join(",")} multiple hidden onChange={elegirFotos} />
        </div>
        {hayTexto ? (
          <button type="submit" aria-label="Enviar mensaje" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1d5a3c] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6fd3a0]">
            ➤
          </button>
        ) : (
          <button type="button" aria-label="Grabar audio" onClick={empezarAGrabar} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1d5a3c] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6fd3a0]">
            🎤
          </button>
        )}
      </form>
    </div>
  );
}
