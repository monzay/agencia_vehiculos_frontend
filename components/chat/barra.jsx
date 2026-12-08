"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Mic, Plus, SendHorizontal, Trash2 } from "lucide-react";
import { MAX_BYTES_ARCHIVO, MAX_FOTOS, MAX_SEGUNDOS_AUDIO, TIPOS_DE_AUDIO, TIPOS_DE_FOTO, archivoAEnvio } from "@/lib/chat";

const TIPO_DE_GRABACION = "audio/webm";
const enfoque = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#21c063]";
const botonRedondo = `flex size-10 shrink-0 items-center justify-center rounded-full text-white/80 hover:text-white disabled:opacity-40 ${enfoque}`;
const botonVerde = `flex size-11 shrink-0 items-center justify-center rounded-full bg-[#21c063] text-[#0b0b0b] disabled:opacity-40 ${enfoque}`;

const cortarPistas = (flujo) => flujo.getTracks().forEach((pista) => pista.stop());

const formatoTiempo = (segundos) => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;

/** Barra de abajo: texto, foto y micrófono. `alEnviar` recibe `{ texto }`, `{ imagenes }` o `{ audio }`. */
export function Barra({ alEnviar }) {
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");
  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const selectorDeFotos = useRef(null);
  const [esperandoPermiso, setEsperandoPermiso] = useState(false);
  const grabacion = useRef(null);
  const pidiendoPermiso = useRef(false);
  const montado = useRef(true);
  const campoDeTexto = useRef(null);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      grabacion.current?.cancelar();
    };
  }, []);

  function enviarTexto(evento) {
    evento.preventDefault();
    const limpio = texto.trim();
    if (!limpio) return;
    setTexto("");
    setAviso("");
    alEnviar({ texto: limpio });
    campoDeTexto.current?.focus();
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
    if (pidiendoPermiso.current) return;
    pidiendoPermiso.current = true;
    setEsperandoPermiso(true);
    let flujo;
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (montado.current) setAviso("Para mandar audios hay que permitir el micrófono. Podés seguir escribiendo.");
      return;
    } finally {
      pidiendoPermiso.current = false;
      if (montado.current) setEsperandoPermiso(false);
    }
    if (!montado.current) {
      cortarPistas(flujo);
      return;
    }
    const trozos = [];
    let descartar = false;
    let reloj = null;
    let grabador;
    try {
      grabador = new MediaRecorder(flujo, MediaRecorder.isTypeSupported?.(TIPO_DE_GRABACION) ? { mimeType: TIPO_DE_GRABACION } : undefined);
      grabador.start();
    } catch {
      cortarPistas(flujo);
      setAviso("No pudimos grabar el audio. Podés escribir o mandar una foto.");
      return;
    }
    const inicio = Date.now();
    reloj = setInterval(() => {
      const transcurridos = Math.floor((Date.now() - inicio) / 1000);
      setSegundos(Math.min(transcurridos, MAX_SEGUNDOS_AUDIO));
      if (transcurridos >= MAX_SEGUNDOS_AUDIO && grabador.state !== "inactive") grabador.stop();
    }, 1000);
    grabador.ondataavailable = (evento) => trozos.push(evento.data);
    grabador.onstop = async () => {
      clearInterval(reloj);
      cortarPistas(flujo);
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
      detener: () => {
        if (grabador.state !== "inactive") grabador.stop();
      },
      cancelar: () => {
        descartar = true;
        if (grabador.state !== "inactive") grabador.stop();
      },
    };
    setAviso("");
    setGrabando(true);
  }

  if (grabando) {
    return (
      <div className="flex items-center gap-2 bg-[#0b0b0b] px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 text-white">
        <button type="button" aria-label="Cancelar grabación" onClick={() => grabacion.current?.cancelar()} className={botonRedondo}>
          <Trash2 aria-hidden="true" className="size-6" />
        </button>
        <p className="flex-1 text-sm">
          <span role="status" className="sr-only">Grabando</span>
          <span aria-hidden="true">
            <span className="mr-2 inline-block size-2 animate-pulse rounded-full bg-red-500" />
            Grabando {formatoTiempo(segundos)}
          </span>
        </p>
        <button type="button" aria-label="Detener y enviar audio" onClick={() => grabacion.current?.detener()} className={botonVerde}>
          <SendHorizontal aria-hidden="true" className="size-6" />
        </button>
      </div>
    );
  }

  const hayTexto = texto.trim().length > 0;
  const abrirSelectorDeFotos = () => selectorDeFotos.current?.click();
  return (
    <div className="bg-[#0b0b0b] px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      {aviso && (
        <p role="alert" className="mb-2 rounded-md bg-red-950/60 px-3 py-1.5 text-sm text-red-200">
          {aviso}
        </p>
      )}
      <form onSubmit={enviarTexto} className="flex items-center gap-1">
        <button type="button" aria-label="Adjuntar foto" onClick={abrirSelectorDeFotos} className={botonRedondo}>
          <Plus aria-hidden="true" className="size-6" />
        </button>
        <div className="flex min-w-0 flex-1 items-center rounded-full bg-[#1f2121] pl-4 pr-1">
          <input
            ref={campoDeTexto}
            type="text"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            maxLength={4096}
            placeholder="Escribí un mensaje"
            aria-label="Mensaje"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-white placeholder:text-white/40 focus:outline-none"
          />
          {!hayTexto && (
            <button type="button" aria-label="Enviar foto" onClick={abrirSelectorDeFotos} className={botonRedondo}>
              <Camera aria-hidden="true" className="size-6" />
            </button>
          )}
          <input ref={selectorDeFotos} type="file" accept={TIPOS_DE_FOTO.join(",")} multiple hidden onChange={elegirFotos} />
        </div>
        {hayTexto ? (
          <button type="submit" aria-label="Enviar mensaje" className={botonVerde}>
            <SendHorizontal aria-hidden="true" className="size-6" />
          </button>
        ) : (
          <button type="button" aria-label="Grabar audio" onClick={empezarAGrabar} disabled={esperandoPermiso} className={`${botonRedondo} text-[#21c063] hover:text-[#21c063]`}>
            <Mic aria-hidden="true" className="size-6" />
          </button>
        )}
      </form>
    </div>
  );
}
