"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Barra } from "@/components/chat/barra";
import { Burbuja } from "@/components/chat/burbuja";
import { Cabecera } from "@/components/chat/cabecera";
import { baseDelBackend, crearClienteChat, crearLector, enviarConReintento, juntarMensajes, nuevoIdDeMensaje } from "@/lib/chat";

const TEXTO_FOTO = "📷 Foto";
const TEXTO_AUDIO = "🎤 Audio";

const textoLocal = ({ texto, imagenes }) => texto ?? (imagenes ? TEXTO_FOTO : TEXTO_AUDIO);
const ultimoId = (mensajes) => mensajes.reduce((mayor, { id }) => Math.max(mayor, Number(id)), 0);

/** Un mensaje enviado queda en pantalla hasta que la lectura trae el del servidor. */
const sinReflejados = (locales, mensajes) =>
  locales.filter(
    (local) => local.estado !== "enviado" || !mensajes.some((m) => m.autor === "cliente" && Number(m.id) > local.desde && (m.texto === local.mensaje.texto || local.mensaje.texto === undefined))
  );

export default function PaginaDelChat() {
  const [cliente] = useState(() => crearClienteChat({ base: baseDelBackend() }));
  const [pantalla, setPantalla] = useState("cargando");
  const [mensajes, setMensajes] = useState([]);
  const [locales, setLocales] = useState([]);
  const ultimoIdLeido = useRef(0);
  const mensajesLeidos = useRef([]);
  const lista = useRef(null);

  const aplicar = useCallback((nuevos) => {
    const juntos = juntarMensajes(mensajesLeidos.current, nuevos);
    mensajesLeidos.current = juntos;
    ultimoIdLeido.current = ultimoId(juntos);
    setMensajes(juntos);
    setLocales((previos) => sinReflejados(previos, juntos));
  }, []);

  useEffect(() => {
    let cancelado = false;
    const lector = crearLector({ leer: () => cliente.leer(ultimoIdLeido.current), alLeer: ({ mensajes: nuevos }) => aplicar(nuevos),
      alFallar: (error) => {
        if (!error?.vencido) return;
        lector.detener();
        setPantalla("vencido");
      },
    });
    (async () => {
      if (!cliente.credencial()) {
        setPantalla("vencido");
        return;
      }
      try {
        let hayMas = true;
        while (hayMas && !cancelado) {
          const lectura = await cliente.leer(ultimoIdLeido.current);
          aplicar(lectura.mensajes);
          hayMas = lectura.hayMas && lectura.mensajes.length > 0;
        }
        if (cancelado) return;
        setPantalla("charla");
        lector.iniciar();
      } catch (error) {
        if (cancelado) return;
        setPantalla(error?.vencido ? "vencido" : "error");
      }
    })();
    return () => {
      cancelado = true;
      lector.detener();
    };
  }, [cliente, aplicar]);

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [mensajes, locales]);

  const marcar = (id, cambios) => setLocales((previos) => previos.map((local) => (local.id === id ? { ...local, ...cambios } : local)));

  async function mandar(local) {
    marcar(local.id, { estado: "enviando" });
    try {
      const respuesta = await enviarConReintento(cliente, local.mensaje);
      marcar(local.id, { estado: "enviado" });
      aplicar(respuesta.mensajes ?? []);
    } catch (error) {
      if (error?.vencido) setPantalla("vencido");
      else marcar(local.id, { estado: "error" });
    }
  }

  function enviar(contenido) {
    const id = nuevoIdDeMensaje();
    const desde = ultimoIdLeido.current;
    const local = { id, desde, estado: "enviando", hora: new Date().toISOString(), mensaje: { id, desde, ...contenido } };
    setLocales((previos) => [...previos, local]);
    mandar(local);
  }

  if (pantalla === "cargando") {
    return <p role="status" className="flex flex-1 items-center justify-center text-white/70">Abriendo el chat…</p>;
  }
  if (pantalla === "vencido") {
    return (
      <main className="flex flex-1 items-center justify-center p-6 text-center">
        <p role="status" className="max-w-xs text-white/80">Este enlace venció. Escribinos por WhatsApp y te mandamos uno nuevo.</p>
      </main>
    );
  }
  if (pantalla === "error") {
    return (
      <main className="flex flex-1 items-center justify-center p-6 text-center">
        <p role="alert" className="max-w-xs text-white/80">No pudimos cargar la charla. Probá de nuevo en un rato.</p>
      </main>
    );
  }
  return (
    <>
      <Cabecera />
      <main ref={lista} className="flex-1 overflow-y-auto px-3 py-3">
        <ul className="flex flex-col gap-1.5">
          {mensajes.map((mensaje) => (
            <Burbuja key={mensaje.id} mensaje={mensaje} />
          ))}
          {locales.map((local) => (
            <Burbuja
              key={local.id}
              mensaje={{ id: local.id, autor: "cliente", texto: textoLocal(local.mensaje), fotos: null, hora: local.hora }}
              estado={local.estado}
              alReintentar={() => mandar(local)}
            />
          ))}
        </ul>
      </main>
      <Barra alEnviar={enviar} />
    </>
  );
}
