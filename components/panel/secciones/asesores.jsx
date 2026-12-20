"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UserPlus, Mail, Phone, Send, Loader2, Pencil, Trash2, KeyRound, ShieldCheck, ShieldOff, Lock, Link2, Check, Copy, AlertTriangle } from "lucide-react";
import { crearAsesor, actualizarAsesor, eliminarAsesor } from "@/lib/api";
import { obtenerSeccionesDeAsesores, obtenerSeccionesDeAsesor, guardarSeccionesDeAsesor } from "@/lib/api-permisos";
import { SECCIONES_DELEGABLES, SECCIONES_INFO, etiquetasDeAsesor, esRespuestaVigente, seccionesAGuardar } from "@/lib/permisos";
import { Boton } from "../ui/boton";
import { Tabla, FILA, CELDA } from "../ui/tabla";
import { Modal, ModalPie } from "../ui/modal";
import { Campo } from "../ui/campo";
import { Insignia } from "../ui/insignia";
import { ConfirmarModal } from "../ui/confirmar-modal";

const FORM_VACIO = {
  nombre: "",
  email: "",
  password: "",
};

const COLUMNAS = [
  { label: "Asesor" },
  { label: "Teléfono" },
  { label: "Correo" },
  { label: "Acceso" },
];
const COLUMNA_ACCIONES = { label: "Acciones", alinear: "right" };

// Link de captación del asesor: el que publica en sus redes para que las
// consultas que entren por ahí queden atribuidas a él.
//
// El link sale siempre con el dominio público de la web (NEXT_PUBLIC_SITE_URL),
// aunque el panel se use desde otra dirección: es lo que el asesor publica.
// Sin la variable se usa el origen actual; se resuelve recién al copiar porque
// en el servidor no hay `window`.
// Quien entra por el link cae directo en el catálogo (ver app/a/[slug]/route.js).
const SITIO = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");
const DOMINIO_VISIBLE = SITIO.replace(/^https?:\/\//, "");

function LinkCaptacion({ slug }) {
  const [copiado, setCopiado] = useState(false);
  if (!slug) return null;

  const copiar = async () => {
    const url = `${SITIO || window.location.origin}/a/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // La API de portapapeles falla sin permiso o fuera de contexto seguro, y
      // si la excepción sube, el botón no muestra NADA y parece roto. Respaldo
      // con un textarea, que funciona donde la API no.
      const caja = document.createElement("textarea");
      caja.value = url;
      caja.style.position = "fixed";
      caja.style.opacity = "0";
      document.body.appendChild(caja);
      caja.select();
      document.execCommand("copy");
      caja.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  };

  return (
    <div className="mt-2">
      <span className="block text-[10px] uppercase tracking-wider text-muted-foreground/70 mb-1">
        Link de captación
      </span>
      <div className="flex items-center gap-1.5">
        <span
          title="Este link identifica al asesor: las consultas que entren por acá son suyas"
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary px-2 py-1 font-mono text-[11px] text-foreground"
        >
          <Link2 className="w-3 h-3 shrink-0 text-accent" />
          {DOMINIO_VISIBLE}/a/{slug}
        </span>
        <Boton
          variante={copiado ? "primario" : "secundario"}
          tamano="sm"
          onClick={copiar}
          title="Copiar el link completo al portapapeles"
        >
          {copiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copiado ? "¡Copiado!" : "Copiar"}
        </Boton>
      </div>
    </div>
  );
}

// Casillas de secciones de la ficha: solo para el admin, sobre un asesor con cuenta.
function BloqueSecciones({ tieneCuenta, marcadas, estado, onAlternar }) {
  const cargando = estado === "cargando";
  const fallo = estado === "fallo";
  return (
    <div className="rounded-xl border border-border bg-secondary/30 p-3.5 space-y-2.5">
      <p className="text-xs font-medium text-foreground inline-flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5" /> Secciones
      </p>
      {!tieneCuenta && <p className="text-xs text-muted-foreground">Primero creale una cuenta de acceso</p>}
      {tieneCuenta && cargando && <p className="text-xs text-muted-foreground">Cargando…</p>}
      {tieneCuenta && fallo && (
        <p className="text-xs text-destructive">No se pudieron leer las secciones de este asesor, así que no se pueden cambiar ahora. Cerrá y volvé a abrir la ficha.</p>
      )}
      <div className={`space-y-2 ${tieneCuenta ? "" : "opacity-50"}`}>
        {SECCIONES_DELEGABLES.map((id) => (
          <label key={id} className="flex items-start gap-2.5 cursor-pointer has-[:disabled]:cursor-not-allowed">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
              checked={marcadas.includes(id)}
              disabled={!tieneCuenta || estado !== "listo"}
              onChange={() => onAlternar(id)}
            />
            <span className="min-w-0">
              <span className="block text-sm text-foreground">{SECCIONES_INFO[id].etiqueta}</span>
              <span className="block text-[11px] text-muted-foreground">{SECCIONES_INFO[id].descripcion}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

// Etiquetas de las secciones de un asesor en la lista (solo las ve el admin).
function EtiquetasSecciones({ secciones, cargaFallida }) {
  return (
    <div className="flex flex-wrap gap-1 mt-2">
      {etiquetasDeAsesor(secciones, cargaFallida).map((etiqueta) => (
        <Insignia key={etiqueta} variante="neutral">{etiqueta}</Insignia>
      ))}
    </div>
  );
}

export function SeccionAsesores({ asesores, busqueda, onRecargar, esAdmin = false }) {
  const [abierto, setAbierto] = useState(false);
  const [editId, setEditId] = useState(null); // null = alta, id = edicion
  const [original, setOriginal] = useState(null); // nombre y slug antes de editar
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [borrandoId, setBorrandoId] = useState(null);
  const [aBorrar, setABorrar] = useState(null);
  // Secciones de cada asesor, por id de usuario (solo el admin las pide).
  const [seccionesPorUsuario, setSeccionesPorUsuario] = useState({});
  const [usuarioEditado, setUsuarioEditado] = useState(null); // { usuarioId, tieneCuenta } del asesor abierto
  const [seccionesOriginales, setSeccionesOriginales] = useState([]);
  const [seccionesMarcadas, setSeccionesMarcadas] = useState([]);
  const [estadoSecciones, setEstadoSecciones] = useState("listo"); // cargando | listo | fallo
  const [listaSeccionesFallida, setListaSeccionesFallida] = useState(false);
  // Asesor (usuarioId) cuya ficha está abierta: descarta respuestas tardías de otro.
  const usuarioAbiertoRef = useRef(null);

  const cargarSecciones = useCallback(() => {
    if (!esAdmin) return Promise.resolve();
    return obtenerSeccionesDeAsesores()
      .then((mapa) => {
        setSeccionesPorUsuario(mapa || {});
        setListaSeccionesFallida(false);
      })
      .catch(() => setListaSeccionesFallida(true));
  }, [esAdmin]);

  useEffect(() => {
    cargarSecciones();
  }, [cargarSecciones]);

  const filtrados = useMemo(() => {
    const q = (busqueda || "").trim().toLowerCase();
    if (!q) return asesores;
    return asesores.filter(
      (a) =>
        a.nombre.toLowerCase().includes(q) ||
        (a.email || "").toLowerCase().includes(q) ||
        (a.telefono || "").toLowerCase().includes(q) ||
        (a.telegramId || "").toLowerCase().includes(q)
    );
  }, [asesores, busqueda]);

  const editando = editId != null;
  // Solo avisa si de verdad cambia el nombre y ese asesor ya tenia link publicado.
  const cambiaElLink =
    editando && original?.slug && form.nombre.trim() !== original.nombre;

  function cerrar() {
    usuarioAbiertoRef.current = null;
    setAbierto(false);
  }

  function abrirAlta() {
    usuarioAbiertoRef.current = null;
    setEditId(null);
    setOriginal(null);
    setForm(FORM_VACIO);
    setUsuarioEditado(null);
    setError(null);
    setAbierto(true);
  }

  function abrirEdicion(a) {
    setEditId(a.id);
    // Se guarda cómo estaba para poder avisar si el nombre cambia: el slug lo
    // sigue, y eso rompe los links que el asesor ya publicó.
    setOriginal({ nombre: a.nombre || "", slug: a.slug || "" });
    setForm({
      nombre: a.nombre || "",
      email: a.email || "",
      password: "", // vacío = no cambia la contraseña
    });
    setError(null);
    setAbierto(true);

    const conCuenta = Boolean(a.tieneCuenta && a.usuarioId != null);
    setUsuarioEditado(esAdmin && !a.esAdmin ? { usuarioId: a.usuarioId, tieneCuenta: conCuenta } : null);
    setSeccionesOriginales([]);
    setSeccionesMarcadas([]);
    usuarioAbiertoRef.current = a.usuarioId ?? null;
    setEstadoSecciones(esAdmin && conCuenta ? "cargando" : "listo");
    if (esAdmin && conCuenta) {
      const pedido = a.usuarioId;
      obtenerSeccionesDeAsesor(pedido)
        .then((r) => {
          if (!esRespuestaVigente(pedido, usuarioAbiertoRef.current)) return;
          setSeccionesOriginales(r?.secciones ?? []);
          setSeccionesMarcadas(r?.secciones ?? []);
          setEstadoSecciones("listo");
        })
        .catch((err) => {
          if (!esRespuestaVigente(pedido, usuarioAbiertoRef.current)) return;
          setEstadoSecciones("fallo");
          setError(err.message || "No se pudieron leer las secciones del asesor.");
        });
    }
  }

  function alternarSeccion(id) {
    setSeccionesMarcadas((marcadas) => (marcadas.includes(id) ? marcadas.filter((x) => x !== id) : [...marcadas, id]));
  }

  function cambiar(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function enviar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    if (form.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      setError("El email no es válido.");
      return;
    }
    if (form.password && form.password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      if (editando) {
        await actualizarAsesor(editId, form);
        const aEnviar = seccionesAGuardar({
          tieneCuenta: Boolean(usuarioEditado?.tieneCuenta),
          estado: estadoSecciones,
          marcadas: seccionesMarcadas,
          originales: seccionesOriginales,
        });
        if (aEnviar) {
          try {
            await guardarSeccionesDeAsesor(usuarioEditado.usuarioId, aEnviar);
          } catch (err) {
            // Los datos ya se guardaron: se recarga la lista y el modal sigue abierto con el error.
            onRecargar?.();
            setError(err.message || "Se guardó el asesor, pero no se pudieron guardar sus secciones.");
            return;
          }
          cargarSecciones();
          setSeccionesOriginales(aEnviar);
        }
      } else {
        await crearAsesor(form);
      }
      cerrar();
      onRecargar?.();
    } catch (err) {
      setError(err.message || "No se pudo guardar el asesor.");
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(asesor) {
    setBorrandoId(asesor.id);
    setError(null);
    try {
      await eliminarAsesor(asesor.id);
      setABorrar(null);
      onRecargar?.();
    } catch (err) {
      setError(err.message || "No se pudo eliminar el asesor.");
    } finally {
      setBorrandoId(null);
    }
  }

  // Insignia de acceso y botones de acción: compartidos por tabla (desktop) y tarjetas (móvil).
  const insigniaAcceso = (a) =>
    a.tieneCuenta ? (
      <Insignia variante={a.cuentaActiva ? "exito" : "neutral"}>
        <ShieldCheck className="w-3 h-3" /> {a.cuentaActiva ? "Con acceso" : "Acceso inactivo"}
      </Insignia>
    ) : (
      <Insignia variante="neutral">
        <ShieldOff className="w-3 h-3" /> Sin acceso
      </Insignia>
    );

  const accionesAsesor = (a) =>
    a.esAdmin ? (
      <span
        title="La cuenta del administrador no se puede editar ni eliminar"
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted-foreground"
      >
        <Lock className="w-3.5 h-3.5" />
      </span>
    ) : (
      <div className="flex items-center gap-1.5">
        <Boton variante="secundario" tamano="icono" onClick={() => abrirEdicion(a)} title="Editar">
          <Pencil className="w-3.5 h-3.5" />
        </Boton>
        <Boton variante="peligro" tamano="icono" onClick={() => setABorrar(a)} disabled={borrandoId === a.id} title="Eliminar">
          {borrandoId === a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
        </Boton>
      </div>
    );

  return (
    <div className="space-y-4">
      {/* Barra superior */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-muted-foreground">
          {asesores.length} {asesores.length === 1 ? "asesor" : "asesores"} en total
        </p>
        {esAdmin && (
          <Boton variante="primario" onClick={abrirAlta}>
            <UserPlus className="w-4 h-4" /> Nuevo asesor
          </Boton>
        )}
      </div>

      {error && !abierto && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Desktop: tabla */}
      <div className="hidden md:block">
        <Tabla columnas={esAdmin ? [...COLUMNAS, COLUMNA_ACCIONES] : COLUMNAS} vacio={filtrados.length === 0} mensajeVacio="No hay asesores que coincidan.">
          {filtrados.map((a) => (
            <tr key={a.id} className={FILA}>
              <td className={CELDA}>
                <p className="font-medium text-foreground">{a.nombre}</p>
                {a.telegramId && (
                  <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
                    <Send className="w-3 h-3" /> {a.telegramId}
                  </p>
                )}
                <LinkCaptacion slug={a.slug} />
              </td>
              <td className={`${CELDA} text-muted-foreground`}>
                {a.telefono ? (
                  <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {a.telefono}</span>
                ) : "—"}
              </td>
              <td className={`${CELDA} text-muted-foreground`}>
                {a.email ? (
                  <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {a.email}</span>
                ) : "—"}
              </td>
              <td className={CELDA}>
                {insigniaAcceso(a)}
                {esAdmin && !a.esAdmin && <EtiquetasSecciones secciones={seccionesPorUsuario[a.usuarioId]} cargaFallida={listaSeccionesFallida} />}
              </td>
              {esAdmin && (
                <td className={CELDA}>
                  <div className="flex items-center justify-end gap-1.5">{accionesAsesor(a)}</div>
                </td>
              )}
            </tr>
          ))}
        </Tabla>
      </div>

      {/* Móvil: tarjetas */}
      <div className="md:hidden space-y-3">
        {filtrados.length === 0 ? (
          <p className="text-center py-14 text-sm text-muted-foreground rounded-xl border border-border bg-card">No hay asesores que coincidan.</p>
        ) : (
          filtrados.map((a) => (
            <div key={a.id} className="rounded-xl border border-border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">{a.nombre}</p>
                  {a.telegramId && (
                    <p className="text-xs text-muted-foreground inline-flex items-center gap-1"><Send className="w-3 h-3" /> {a.telegramId}</p>
                  )}
                  <LinkCaptacion slug={a.slug} />
                </div>
                {insigniaAcceso(a)}
              </div>
              {esAdmin && !a.esAdmin && <EtiquetasSecciones secciones={seccionesPorUsuario[a.usuarioId]} cargaFallida={listaSeccionesFallida} />}
              <div className="flex flex-col gap-1 mt-2 text-xs text-muted-foreground">
                {a.telefono && <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 shrink-0" /> {a.telefono}</span>}
                {a.email && <span className="inline-flex items-center gap-1.5 break-all"><Mail className="w-3.5 h-3.5 shrink-0" /> {a.email}</span>}
              </div>
              {esAdmin && <div className="flex justify-end mt-2">{accionesAsesor(a)}</div>}
            </div>
          ))
        )}
      </div>

      {/* Modal de alta / edicion */}
      {abierto && (
        <Modal
          titulo={editando ? "Editar asesor" : "Nuevo asesor"}
          icono={editando ? Pencil : UserPlus}
          onCerrar={cerrar}
          ancho="max-w-md"
        >
          <form onSubmit={enviar} className="px-6 py-5 space-y-4 overflow-auto">
            <Campo label="Nombre *" valor={form.nombre} onCambio={(v) => cambiar("nombre", v)} placeholder="Ej: Juan Pérez" autoFocus />

            {/* El slug del link de captación se regenera a partir del nombre, así
                que renombrar rompe lo que el asesor ya publicó. Se avisa recién
                cuando el nombre cambió de verdad, para no gritar sin motivo. */}
            {cambiaElLink && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-medium text-foreground">
                    Al cambiar el nombre también cambia el link de captación.
                  </p>
                  <p className="text-muted-foreground mt-1">
                    El actual es <span className="font-mono text-foreground">/a/{original.slug}</span> y va a
                    dejar de funcionar. Todo lo que este asesor haya publicado en sus redes con ese link deja de
                    identificarlo, y esas consultas pasan al reparto por turnos.
                  </p>
                  <p className="text-muted-foreground mt-1">
                    Si el asesor ya publicó su link, avisale que lo reemplace por el nuevo.
                  </p>
                </div>
              </div>
            )}

            {/* Acceso al panel: email (usuario) + contraseña */}
            <div className="rounded-xl border border-border bg-secondary/30 p-3.5 space-y-3">
              <p className="text-xs font-medium text-foreground inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Acceso al panel
              </p>
              <Campo
                label="Email (usuario para ingresar)"
                tipo="email"
                valor={form.email}
                onCambio={(v) => cambiar("email", v)}
                placeholder="asesor@agencia.com"
              />
              <Campo
                label={editando ? "Nueva contraseña" : "Contraseña"}
                tipo="password"
                valor={form.password}
                onCambio={(v) => cambiar("password", v)}
                placeholder={editando ? "Dejar vacío para no cambiarla" : "Mínimo 6 caracteres"}
              />
              <p className="text-[11px] text-muted-foreground">
                {editando
                  ? "Escribí una nueva contraseña solo si querés cambiarla. Si el asesor aún no tiene acceso, se le crea al asignarle una."
                  : "Completá email + contraseña para darle acceso al panel. Si lo dejás vacío, el asesor queda sin acceso."}
              </p>
            </div>

            {editando && usuarioEditado && (
              <BloqueSecciones
                tieneCuenta={usuarioEditado.tieneCuenta}
                marcadas={seccionesMarcadas}
                estado={estadoSecciones}
                onAlternar={alternarSeccion}
              />
            )}

            {error && (
              <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-2.5 text-sm text-destructive">
                {error}
              </div>
            )}

            <ModalPie className="px-0 pb-0 border-t-0">
              <Boton variante="fantasma" onClick={cerrar}>
                Cancelar
              </Boton>
              <Boton type="submit" variante="primario" cargando={guardando}>
                {guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear asesor"}
              </Boton>
            </ModalPie>
          </form>
        </Modal>
      )}

      <ConfirmarModal
        abierto={!!aBorrar}
        mensaje={`¿Seguro querés eliminar al asesor "${aBorrar?.nombre}"? Esta acción no se puede deshacer.`}
        cargando={borrandoId === aBorrar?.id}
        onConfirmar={() => borrar(aBorrar)}
        onCancelar={() => setABorrar(null)}
      />
    </div>
  );
}
