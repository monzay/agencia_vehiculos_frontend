"use client";

import { useId, useImperativeHandle } from "react";
import { Search } from "lucide-react";
import { combinadorClases as cn } from "@/lib/utilidades";
import { Boton } from "../../ui/boton";
import { CLASE_INPUT } from "../../ui/campo";
import { Aviso } from "../documentos/campos";
import { CAMPOS, enlacesSeguros, soloCifras } from "./datos-tecnicos-estado";
import { useDatosTecnicos } from "./use-datos-tecnicos";

// Datos técnicos del formulario de vehículos. El botón propone lo que encuentra en
// internet; nada se guarda hasta que la persona guarda el vehículo.

const opcion = (valor, texto) => ({ valor, texto });

const DEFINICION = {
  valvulas: { etiqueta: "Válvulas" },
  airbags: { etiqueta: "Airbags" },
  aire: { etiqueta: "Aire acondicionado", opciones: [opcion("si", "Sí"), opcion("no", "No")] },
  direccion: {
    etiqueta: "Dirección",
    opciones: [
      opcion("mecanica", "Mecánica"),
      opcion("asistida", "Asistida"),
      opcion("hidraulica", "Hidráulica"),
      opcion("electrohidraulica", "Electrohidráulica"),
      opcion("electrica", "Eléctrica"),
    ],
  },
};

function textoDeNota(nota, hayEnlaces) {
  if (nota.deInternet) return "De internet, revisalo";
  return hayEnlaces ? "Las páginas no coinciden" : "No encontrado";
}

function Nota({ id, campo, nota }) {
  const enlaces = enlacesSeguros(nota.enlaces);
  return (
    <p id={id} data-testid={`nota-${campo}`} className="mt-1 text-xs text-muted-foreground">
      {textoDeNota(nota, enlaces.length > 0)}
      {enlaces.map(({ url, sitio }) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-2 inline-block break-all underline hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          {sitio}
        </a>
      ))}
    </p>
  );
}

function Casillero({ campo, valor, nota, onCambio, deshabilitado }) {
  const id = useId();
  const { etiqueta, opciones } = DEFINICION[campo];
  const comunes = {
    id,
    value: valor,
    disabled: deshabilitado,
    "aria-describedby": nota ? `${id}-nota` : undefined,
    className: cn(CLASE_INPUT, "h-9 disabled:opacity-50"),
  };
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-medium text-muted-foreground mb-1.5">{etiqueta}</label>
      {opciones ? (
        <select {...comunes} onChange={(e) => onCambio(e.target.value)}>
          <option value="">Sin dato</option>
          {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
        </select>
      ) : (
        <input {...comunes} inputMode="numeric" onChange={(e) => onCambio(soloCifras(e.target.value))} />
      )}
      {nota && <Nota id={`${id}-nota`} campo={campo} nota={nota} />}
    </div>
  );
}

function Avisos({ carga, error, revisar, notas, terminada }) {
  const completado = Object.values(notas).some((nota) => nota.deInternet);
  return (
    <div aria-live="polite" className="space-y-2">
      {terminada && <p className="sr-only">Búsqueda terminada</p>}
      {carga === "cargando" && <p className="text-xs text-muted-foreground">Cargando los datos técnicos…</p>}
      {carga === "fallo" && (
        <div role="alert">
          <Aviso>No se pudieron cargar los datos técnicos guardados. Si guardás el vehículo, quedan como están.</Aviso>
        </div>
      )}
      {error && (
        <div role="alert">
          <Aviso>{error}</Aviso>
        </div>
      )}
      {revisar && <Aviso tono="alerta">Revisá estos datos: cambió el vehículo</Aviso>}
      {completado && <p className="text-xs text-muted-foreground">Revisalos antes de guardar.</p>}
    </div>
  );
}

// `ref.current.guardar(refDelVehiculo)` se llama después de guardar el vehículo.
export function DatosTecnicos({ ref, vehiculo, refVehiculo }) {
  const tituloId = useId();
  const datos = useDatosTecnicos(vehiculo, refVehiculo);
  useImperativeHandle(ref, () => ({ guardar: datos.guardar }));
  const sinCargar = datos.carga !== "lista";

  return (
    <div role="group" aria-labelledby={tituloId} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={tituloId} className="text-xs font-medium text-muted-foreground">Datos técnicos (opcionales)</span>
        <Boton tamano="sm" onClick={datos.buscar} cargando={datos.buscando} disabled={sinCargar}>
          {!datos.buscando && <Search className="w-3.5 h-3.5" />}
          {datos.buscando ? "Buscando…" : "Buscar datos técnicos"}
        </Boton>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CAMPOS.map((campo) => (
          <Casillero
            key={campo}
            campo={campo}
            valor={datos.valores[campo]}
            nota={datos.notas[campo]}
            onCambio={(valor) => datos.cambiar(campo, valor)}
            deshabilitado={sinCargar}
          />
        ))}
      </div>
      <Avisos carga={datos.carga} error={datos.error} revisar={datos.revisar} notas={datos.notas} terminada={datos.terminada} />
    </div>
  );
}
