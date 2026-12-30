"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  obtenerMe,
  logout,
  obtenerResumenLeads,
  obtenerAsesores,
  obtenerVehiculosAdmin,
  obtenerDescuentos,
  obtenerPromociones,
  obtenerConfig,
  obtenerUbicacion,
  obtenerHorarios,
  contarNovedades,
  marcarSeccionVista,
  getToken,
} from "@/lib/api";
import { obtenerMisPermisos } from "@/lib/api-permisos";
import { puedeVer, puedeGestionarVehiculos, seccionTrasCambio, permisosVigentes as permisosDe, destinoTrasCrear } from "@/lib/permisos";
import { BarraLateral, seccionesPermitidas } from "./barra-lateral";
import { destinoDeVolver } from "@/lib/consultas-lista";
import { Encabezado } from "./encabezado";
import { Aviso } from "./secciones/documentos/campos";
import { ConsultasError } from "./consultas-error";
import { SeccionResumen } from "./secciones/resumen";
import { SeccionConsultas } from "./secciones/consultas";
import { AvanzarConsulta } from "./secciones/avanzar-consulta";
import { SeccionClientes } from "./secciones/clientes";
import { SeccionFinanciacion } from "./secciones/financiacion";
import { SeccionTramites } from "./secciones/tramites";
import { SeccionDocumentos } from "./secciones/documentos";
import { SeccionSenas } from "./secciones/senas";
import { SeccionAsesores } from "./secciones/asesores";
import { SeccionEntregas } from "./secciones/entregas";
import { SeccionVehiculos } from "./secciones/vehiculos";
import { SeccionContabilidad } from "./secciones/contabilidad";
import { SeccionDescuentos } from "./secciones/descuentos";
import { SeccionConfiguracion } from "./secciones/configuracion";

// Secciones con badge de novedades en el sidebar. Deben coincidir con las que
// acepta /api/novedades/:seccion.
const SECCIONES_CON_NOVEDADES = ["consultas", "clientes", "financiacion", "descuentos"];

// `consultaId` viene de /admin/<sesionId>, el link de los avisos de lead a
// Telegram: entra directo a Consultas con esa consulta ya abierta.
export function Panel({ consultaId = null }) {
  const router = useRouter();
  const [seccionElegida, setSeccionElegida] = useState(consultaId ? "consultas" : "resumen");
  // La sección de la que se vino: "Volver" de Consultas (pantalla completa) lleva ahí.
  const [seccionAnterior, setSeccionAnterior] = useState(null);
  const [colapsada, setColapsada] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false); // drawer del sidebar en móvil
  const [busqueda, setBusqueda] = useState("");
  // Trámite a abrir al entrar a Documentos: { id, modalidad }. Lo piden
  // Trámites al crear uno y Señas al iniciar uno.
  const [tramiteAAbrir, setTramiteAAbrir] = useState(null);
  // La consulta que está avanzando el admin (botón Avanzar).
  const [consultaAAvanzar, setConsultaAAvanzar] = useState(null);
  // Aviso cuando una operación se creó pero el usuario no puede ver la sección donde sigue.
  const [avisoOperacion, setAvisoOperacion] = useState(null);

  const [usuario, setUsuario] = useState(null); // { id, nombre, rol }
  // { rol, secciones } de GET /api/permisos/mias; null mientras carga (el menú muestra la base).
  const [permisos, setPermisos] = useState(null);
  const [verificando, setVerificando] = useState(true);

  const [resumen, setResumen] = useState(null);
  const [asesores, setAsesores] = useState([]);
  const [vehiculos, setVehiculos] = useState([]);
  const [descuentos, setDescuentos] = useState([]);
  const [promociones, setPromociones] = useState([]);
  const [config, setConfig] = useState(null);
  const [ubicacion, setUbicacion] = useState(null); // solo la usa Configuración (admin)
  const [horarios, setHorarios] = useState([]);     // solo los usa Configuración (admin)
  const [cargando, setCargando] = useState(true);
  // true recién cuando la primera carga termina bien: antes, Configuración mostraría datos vacíos como reales.
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState(null);
  // Token para forzar recarga de las secciones self-fetch (Clientes/Ventas/Financiación)
  // al tocar "Actualizar".
  const [refrescar, setRefrescar] = useState(0);

  // Novedades por sección desde la última revisión del usuario (badge del sidebar).
  // Los tres mapas van keyeados por sección: { consultas: …, clientes: … }.
  const [novedades, setNovedades] = useState({});   // cuántas hay ahora
  const [vistoAt, setVistoAt] = useState({});       // marca del server
  const [nuevoDesde, setNuevoDesde] = useState({}); // marca "congelada" al entrar (resalta filas)

  const esAdmin = usuario?.rol === "admin";
  // Una sección que el usuario no puede ver cae en Resumen (con los permisos aún sin cargar, solo la base).
  const permisosVigentes = permisosDe(permisos, usuario);
  const seccion = seccionTrasCambio(seccionElegida, permisosVigentes);

  // Los permisos se piden de nuevo al cambiar de sección: si el admin le sacó una al asesor, la pierde acá.
  const setSeccion = (nueva) => {
    if (nueva !== seccion) setSeccionAnterior(seccion);
    setAvisoOperacion(null);
    setSeccionElegida(nueva);
    obtenerMisPermisos()
      .then((p) => {
        setPermisos(p);
        setSeccionElegida((actual) => seccionTrasCambio(actual, p));
      })
      .catch(() => {});
  };
  const destinoVolver = destinoDeVolver({ anterior: seccionAnterior, permitidas: seccionesPermitidas(permisosVigentes) });
  const pantallaCompleta = seccion === "consultas";

  // Abre el legajo de una parte de pago: la piden Señas y Financiación.
  const abrirParteDePago = (id) => {
    if (!destinoTrasCrear(permisosVigentes, "documentos")) {
      setAvisoOperacion("No tenés acceso a Documentos para abrir el legajo.");
      return;
    }
    setTramiteAAbrir({ id, modalidad: "permuta" });
    setSeccion("documentos");
  };

  // Tras crear una operación: si el usuario no ve la sección donde sigue, se queda acá con un aviso.
  const irASenas = () => {
    setConsultaAAvanzar(null);
    if (!destinoTrasCrear(permisosVigentes, "senas")) {
      setAvisoOperacion("Operación creada. Queda registrada en Señas, que no tenés habilitada.");
      return;
    }
    setSeccion("senas");
  };
  const irAlTramite = (tramite) => {
    setConsultaAAvanzar(null);
    if (!destinoTrasCrear(permisosVigentes, "documentos")) {
      setAvisoOperacion("Operación creada. Su legajo queda en Documentos, que no tenés habilitada.");
      return;
    }
    setTramiteAAbrir(tramite);
    setSeccion("documentos");
  };
  const verAvance = (avance) => (avance.tipo === "tramite" ? irAlTramite({ id: avance.id, modalidad: avance.modalidad }) : irASenas());

  // Guard de sesión: sin token o token inválido → /login.
  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    obtenerMe()
      .then((u) => {
        setUsuario(u);
        setVerificando(false);
        obtenerMisPermisos().then(setPermisos).catch(() => {});
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  const cargar = useCallback(() => {
    setCargando(true);
    setError(null);
    // Clientes/Ventas/Financiación se piden solos (paginado) → se refrescan por token.
    setRefrescar((n) => n + 1);
    const peticiones = [
      obtenerResumenLeads(),
      obtenerAsesores(),
      obtenerVehiculosAdmin(),
      obtenerDescuentos(),
      obtenerPromociones(),
      obtenerConfig(),
      esAdmin ? obtenerUbicacion() : Promise.resolve(null),
      esAdmin ? obtenerHorarios() : Promise.resolve([]),
    ];
    Promise.all(peticiones)
      .then(([r, a, v, d, p, c, u, h]) => {
        setResumen(r || null);
        setAsesores(a || []);
        setVehiculos(v || []);
        setDescuentos(d || []);
        setPromociones(p || []);
        setConfig(c || null);
        setUbicacion(u || null);
        setHorarios(h || []);
        setCargado(true);
      })
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [esAdmin]);

  useEffect(() => {
    if (usuario) cargar();
  }, [usuario, cargar]);

  // Contador de novedades: al iniciar sesión y luego cada 60 s.
  const refrescarNovedades = useCallback(() => {
    Promise.all(
      SECCIONES_CON_NOVEDADES.map((s) =>
        contarNovedades(s).then((r) => [s, r]).catch(() => null)
      )
    ).then((res) => {
      const ok = res.filter(Boolean);
      if (!ok.length) return;
      setNovedades((prev) => ({ ...prev, ...Object.fromEntries(ok.map(([s, r]) => [s, r.nuevas])) }));
      setVistoAt((prev) => ({ ...prev, ...Object.fromEntries(ok.map(([s, r]) => [s, r.vistoAt])) }));
    });
  }, []);

  useEffect(() => {
    if (!usuario) return;
    refrescarNovedades();
    const id = setInterval(refrescarNovedades, 60000);
    return () => clearInterval(id);
  }, [usuario, refrescarNovedades]);

  // Al abrir una sección con novedades: congelo la marca previa (para resaltar las
  // filas nuevas de esta visita) y marco "visto ahora" (resetea el contador).
  useEffect(() => {
    if (!usuario || !SECCIONES_CON_NOVEDADES.includes(seccion)) return;
    setNuevoDesde((prev) => ({ ...prev, [seccion]: vistoAt[seccion] ?? null }));
    marcarSeccionVista(seccion)
      .then(() => setNovedades((prev) => ({ ...prev, [seccion]: 0 })))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seccion, usuario]);


  if (verificando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {!pantallaCompleta && <BarraLateral
        seccion={seccion}
        onSeccion={(s) => {
          setSeccion(s);
          setTramiteAAbrir(null);
          setConsultaAAvanzar(null);
          setMenuMovil(false);
        }}
        colapsada={colapsada}
        onColapsar={setColapsada}
        permisos={permisosVigentes}
        abierta={menuMovil}
        onCerrar={() => setMenuMovil(false)}
        novedades={novedades}
      />}

      {/* Backdrop del drawer en móvil */}
      {menuMovil && !pantallaCompleta && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMenuMovil(false)}
          aria-hidden="true"
        />
      )}

      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${pantallaCompleta ? "" : colapsada ? "lg:ml-[72px]" : "lg:ml-[240px]"}`}>
        {!pantallaCompleta && <Encabezado
          seccion={seccion}
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          onActualizar={cargar}
          cargando={cargando}
          usuario={usuario}
          onAbrirMenu={() => setMenuMovil(true)}
        />}

        <main className={seccion === "consultas" ? "flex-1 overflow-hidden" : `flex-1 p-4 sm:p-6 ${seccion === "configuracion" ? "overflow-x-clip" : "overflow-auto"}`}>
          {error && seccion === "consultas" && (
            <ConsultasError
              error={error}
              onReintentar={cargar}
              onVolver={() => setSeccion(destinoVolver ?? "resumen")}
            />
          )}
          {error && seccion !== "consultas" && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-4 text-sm text-destructive">
              No se pudieron cargar los datos. ¿Está encendida la API? ({error})
            </div>
          )}

          {/* Consultas va sin animación: con fill-mode forwards el transform queda y el `fixed` de la charla en el celular se ancla al contenedor, no a la pantalla. */}
          {avisoOperacion && (
            <div className="mb-4">
              <Aviso tono="info">{avisoOperacion}</Aviso>
            </div>
          )}

          {!error && (
            <div key={seccion} className={seccion === "consultas" ? "" : "animate-in fade-in slide-in-from-bottom-4 duration-500"}>
              {seccion === "resumen" && <SeccionResumen resumen={resumen} />}
              {seccion === "consultas" && (
                <SeccionConsultas
                  busqueda={busqueda}
                  onBusqueda={setBusqueda}
                  onActualizar={cargar}
                  cargando={cargando}
                  onVolver={destinoVolver ? () => setSeccion(destinoVolver) : undefined}
                  onCerrarSesion={logout}
                  nuevoDesde={nuevoDesde.consultas}
                  abrirId={consultaId}
                  rol={usuario?.rol}
                  onAvanzar={esAdmin ? setConsultaAAvanzar : undefined}
                  onVerAvance={esAdmin ? verAvance : undefined}
                />
              )}
              {seccion === "clientes" && puedeVer(permisosVigentes, "clientes") && <SeccionClientes busqueda={busqueda} refrescar={refrescar} nuevoDesde={nuevoDesde.clientes} />}
              {seccion === "financiacion" && puedeVer(permisosVigentes, "financiacion") && (
                <SeccionFinanciacion busqueda={busqueda} refrescar={refrescar} onAbrirTramite={abrirParteDePago} />
              )}
              {seccion === "tramites" && puedeVer(permisosVigentes, "tramites") && (
                <SeccionTramites onSenaCreada={irASenas} onTramiteCreado={irAlTramite} />
              )}
              {seccion === "senas" && puedeVer(permisosVigentes, "senas") && (
                <SeccionSenas
                  busqueda={busqueda}
                  esAdmin
                  onAbrirTramite={abrirParteDePago}
                />
              )}
              {seccion === "documentos" && puedeVer(permisosVigentes, "documentos") && (
                <SeccionDocumentos
                  key={tramiteAAbrir?.id ?? "documentos"}
                  busqueda={busqueda}
                  esAdmin
                  abrirTramite={tramiteAAbrir}
                />
              )}
              {seccion === "vehiculos" && <SeccionVehiculos vehiculos={vehiculos} busqueda={busqueda} onRecargar={cargar} esAdmin={puedeGestionarVehiculos(permisosVigentes)} />}
              {seccion === "contabilidad" && puedeVer(permisosVigentes, "contabilidad") && <SeccionContabilidad />}
              {seccion === "descuentos" && (
                <SeccionDescuentos
                  descuentos={descuentos}
                  promociones={promociones}
                  vehiculos={vehiculos}
                  busqueda={busqueda}
                  onRecargar={cargar}
                  esAdmin={esAdmin}
                />
              )}
              {seccion === "asesores" && <SeccionAsesores asesores={asesores} busqueda={busqueda} onRecargar={cargar} esAdmin={esAdmin} />}
              {seccion === "entregas" && puedeVer(permisosVigentes, "entregas") && <SeccionEntregas />}
              {seccion === "configuracion" && esAdmin && !cargado && (
                <div role="status" aria-label="Cargando" className="flex justify-center py-16 text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              )}
              {seccion === "configuracion" && esAdmin && cargado && (
                <SeccionConfiguracion
                  usuario={usuario}
                  onUsuario={setUsuario}
                  config={config}
                  onConfig={setConfig}
                  ubicacion={ubicacion}
                  onUbicacion={setUbicacion}
                  horarios={horarios}
                  onHorarios={setHorarios}
                  asesores={asesores}
                  onRecargar={cargar}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {consultaAAvanzar && (
        <AvanzarConsulta
          key={consultaAAvanzar}
          sesionId={consultaAAvanzar}
          onCerrar={() => setConsultaAAvanzar(null)}
          onSenaCreada={irASenas}
          onTramiteCreado={irAlTramite}
        />
      )}
    </div>
  );
}
