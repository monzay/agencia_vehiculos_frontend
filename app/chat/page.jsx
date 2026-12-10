"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Barra } from "@/components/chat/barra";
import { Burbuja } from "@/components/chat/burbuja";
import { Cabecera } from "@/components/chat/cabecera";
import { Escribiendo } from "@/components/chat/escribiendo";
import { SeparadorDelDia } from "@/components/chat/separador-del-dia";
import { EnlaceVencido } from "@/components/chat/enlace-vencido";
import { armarFilas, mostrarEscribiendo, msHastaApagar } from "@/lib/chat-aspecto";
import { borrarPendiente, pendienteParaMandar, pendienteParaWhatsapp } from "@/lib/consultar-desde-catalogo";
import { urlWhatsAppBotConTexto } from "@/lib/constantes";
import { baseDelBackend, crearClienteChat, crearLector, enviarConReintento, juntarMensajes, nuevoIdDeMensaje } from "@/lib/chat";

const DISTANCIA_AL_FONDO_PX = 80;
const MARGEN_DEL_TEMPORIZADOR_MS = 50;
const MAX_PAGINAS_INICIALES = 20;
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
  const [enviadoEn, setEnviadoEn] = useState(null);
  const [instanteActual, setInstanteActual] = useState(0);
  const ultimoIdLeido = useRef(0);
  const mensajesLeidos = useRef([]);
  const lista = useRef(null);
  const cercaDelFondo = useRef(true);
  const cantidadAnteriorDeLocales = useRef(0);
  const idDelPendiente = useRef(null);
  const pendienteRevisado = useRef(false);

  const aplicar = useCallback((nuevos) => {
    const juntos = juntarMensajes(mensajesLeidos.current, nuevos);
    if (juntos === mensajesLeidos.current) return;
    mensajesLeidos.current = juntos;
    ultimoIdLeido.current = ultimoId(juntos);
    setMensajes(juntos);
    setLocales((previos) => {
      const quedan = sinReflejados(previos, juntos);
      return quedan.length === previos.length ? previos : quedan;
    });
  }, []);

  // Al aparecer la lista (pasar a la charla) baja al final una sola vez.
  const fijarLista = useCallback((nodo) => {
    lista.current = nodo;
    if (nodo) nodo.scrollTop = nodo.scrollHeight;
  }, []);

  const alDesplazar = () => {
    const { scrollHeight, scrollTop, clientHeight } = lista.current;
    cercaDelFondo.current = scrollHeight - scrollTop - clientHeight < DISTANCIA_AL_FONDO_PX;
  };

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
        for (let pagina = 0; hayMas && !cancelado && pagina < MAX_PAGINAS_INICIALES; pagina += 1) {
          const antes = ultimoIdLeido.current;
          const lectura = await cliente.leer(antes);
          aplicar(lectura.mensajes);
          hayMas = lectura.hayMas && ultimoIdLeido.current > antes;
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

  const ultimo = [...mensajes, ...locales.map((local) => ({ autor: "cliente", estado: local.estado }))].at(-1);
  const escribiendo = mostrarEscribiendo({ ultimo, enviadoEn, ahora: instanteActual });

  // Hora del navegador (no la del servidor) del último envío de esta pestaña: al vencer, fuerza un render que apaga el "escribiendo…".
  useEffect(() => {
    if (enviadoEn === null) return undefined;
    const temporizador = setTimeout(() => setInstanteActual(Date.now()), msHastaApagar({ enviadoEn, ahora: Date.now() }) + MARGEN_DEL_TEMPORIZADOR_MS);
    return () => clearTimeout(temporizador);
  }, [enviadoEn]);

  useEffect(() => {
    if (!lista.current) return;
    const acabaDeEnviar = locales.length > cantidadAnteriorDeLocales.current;
    cantidadAnteriorDeLocales.current = locales.length;
    if (cercaDelFondo.current || acabaDeEnviar) lista.current.scrollTop = lista.current.scrollHeight;
  }, [mensajes, locales, escribiendo]);

  const marcar = (id, cambios) => setLocales((previos) => previos.map((local) => (local.id === id ? { ...local, ...cambios } : local)));

  async function mandar(local) {
    const instante = Date.now();
    setEnviadoEn(instante);
    setInstanteActual(instante);
    marcar(local.id, { estado: "enviando" });
    try {
      const respuesta = await enviarConReintento(cliente, local.mensaje);
      marcar(local.id, { estado: "enviado" });
      if (local.id === idDelPendiente.current) borrarPendiente(sessionStorage);
      aplicar(respuesta.mensajes ?? []);
    } catch (error) {
      if (error?.vencido) setPantalla("vencido");
      else marcar(local.id, { estado: "error" });
    }
  }

  function enviar(contenido, id = nuevoIdDeMensaje()) {
    const desde = ultimoIdLeido.current;
    const local = { id, desde, estado: "enviando", hora: new Date().toISOString(), mensaje: { id, desde, ...contenido } };
    setLocales((previos) => [...previos, local]);
    mandar(local);
  }

  // "Consultar" con el chat abierto: al abrirse la charla se manda el pendiente, una sola vez por montaje.
  useEffect(() => {
    if (pantalla === "vencido") {
      // El chat no abre: un "Consultar" reciente sigue por WhatsApp; si no, se descarta.
      const paraWhatsapp = pendienteParaWhatsapp({ sesion: sessionStorage });
      borrarPendiente(sessionStorage);
      if (paraWhatsapp) window.location.assign(urlWhatsAppBotConTexto(paraWhatsapp.texto));
    }
    if (pantalla !== "charla" || pendienteRevisado.current) return;
    pendienteRevisado.current = true;
    const pendiente = pendienteParaMandar({ local: localStorage, sesion: sessionStorage });
    if (!pendiente) return;
    idDelPendiente.current = pendiente.id;
    enviar({ texto: pendiente.texto }, pendiente.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pantalla]);

  if (pantalla === "cargando") {
    return <p role="status" className="flex flex-1 items-center justify-center text-white/70">Abriendo el chat…</p>;
  }
  if (pantalla === "vencido") {
    return <EnlaceVencido />;
  }
  if (pantalla === "error") {
    return (
      <main className="flex flex-1 items-center justify-center p-6 text-center">
        <p role="alert" className="max-w-xs text-white/80">No pudimos cargar la charla. Probá de nuevo en un rato.</p>
      </main>
    );
  }
  const ahora = new Date();
  const localesParaMostrar = locales.map((local) => ({
    id: local.id,
    autor: "cliente",
    texto: textoLocal(local.mensaje),
    fotos: null,
    hora: local.hora,
    estado: local.estado,
    alReintentar: () => mandar(local),
  }));
  const filas = armarFilas([...mensajes, ...localesParaMostrar], ahora);
  return (
    <>
      <Cabecera escribiendo={escribiendo} />
      <main ref={fijarLista} onScroll={alDesplazar} className="flex-1 overflow-y-auto px-3 py-3">
        <ul role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversación" tabIndex={0} className="flex flex-col gap-0.5">
          {filas.map((fila) =>
            fila.tipo === "dia" ? (
              <SeparadorDelDia key={fila.clave} etiqueta={fila.etiqueta} />
            ) : (
              <Burbuja key={fila.mensaje.id} mensaje={fila.mensaje} conCola={fila.conCola} estado={fila.mensaje.estado} alReintentar={fila.mensaje.alReintentar} />
            ),
          )}
        </ul>
        {escribiendo && <Escribiendo />}
      </main>
      <Barra alEnviar={enviar} />
    </>
  );
}
