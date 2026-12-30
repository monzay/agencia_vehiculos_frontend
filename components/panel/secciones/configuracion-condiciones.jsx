"use client";

import { Plus, X } from "lucide-react";
import { aOpcion, deOpcion, validarNombreNuevo } from "@/lib/condiciones-venta";
import { CLASE_CAMPO, ErrorDeCarga, ID_FORMULARIO } from "./configuracion-ui";
import { PreguntaOpciones, SIN_DEFINIR } from "./configuracion-opciones";
import { CLASE_INPUT } from "../ui/campo";
import { cn } from "@/lib/utilidades";
import { Boton } from "@/components/interfaz/boton";
import { Input } from "@/components/interfaz/entrada";
import { Label } from "@/components/interfaz/etiqueta";

const SI_NO = [
  { valor: "si", texto: "Sí" },
  { valor: "no", texto: "No" },
  { valor: SIN_DEFINIR, texto: "Sin definir" },
];

const TIPOS = [
  { valor: "fija", texto: "Solo fija" },
  { valor: "uva", texto: "Solo UVA" },
  { valor: "fija_y_uva", texto: "Fija y UVA" },
  { valor: SIN_DEFINIR, texto: "Sin definir" },
];

// Sí / No / Sin definir sobre un campo true/false/null.
function PreguntaSiNo({ valor, onCambio, ...props }) {
  return <PreguntaOpciones {...props} opciones={SI_NO} valor={aOpcion(valor)} onCambio={(v) => onCambio(deOpcion(v))} />;
}

// Lista de nombres con campo para agregar y una cruz para sacar cada uno.
// `ejemplo`: texto de ayuda del campo (no se guarda solo).
function ListaNombres({ id, singular, ejemplo, nombres, onCambio, texto: nuevo, onTexto, onError }) {
  function agregar() {
    const error = validarNombreNuevo(nombres, nuevo);
    if (error) return onError(error);
    onError(null);
    onCambio([...nombres, nuevo.trim()]);
    onTexto("");
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {nombres.length > 0 && (
        <ul className="flex min-w-0 max-w-full flex-wrap gap-2">
          {nombres.map((nombre) => (
            <li key={nombre} className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md border border-border bg-secondary py-1 pl-2.5 pr-1 text-sm">
              <span className="min-w-0 wrap-anywhere">{nombre}</span>
              <button
                type="button"
                aria-label={`Sacar ${nombre}`}
                onClick={() => onCambio(nombres.filter((n) => n !== nombre))}
                className="shrink-0 rounded p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex min-w-0 basis-full flex-col gap-2 sm:basis-96 sm:flex-row">
        <Label htmlFor={id} className="sr-only">
          {`Agregar ${singular}`}
        </Label>
        <Input
          id={id}
          value={nuevo}
          className={cn(CLASE_CAMPO, "max-sm:h-11 sm:flex-1")}
          placeholder={ejemplo}
          onChange={(e) => onTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              agregar();
            }
          }}
        />
        <Boton type="button" variant="outline" onClick={agregar} className="max-sm:h-11">
          <Plus className="w-4 h-4" />
          {`Agregar ${singular}`}
        </Boton>
      </div>
    </div>
  );
}

function CampoDetalle({ id, etiqueta, ejemplo, valor, onCambio }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input className={CLASE_CAMPO} id={id} value={valor ?? ""} placeholder={ejemplo} maxLength={200} onChange={(e) => onCambio(e.target.value)} />
    </div>
  );
}

function CampoRespuestaGarantia({ valor, onCambio, ayudaId }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor="cv-garantia-respuesta">Qué responde el bot si preguntan por la garantía</Label>
      <textarea
        id="cv-garantia-respuesta"
        rows={3}
        maxLength={200}
        value={valor ?? ""}
        placeholder="Antes de decidir podés traer a tu mecánico de confianza para que lo revise."
        aria-describedby={ayudaId}
        onChange={(e) => onCambio(e.target.value)}
        className={cn(CLASE_INPUT, CLASE_CAMPO, "py-2")}
      />
    </div>
  );
}

function CamposFinanciacion({ estado, cambiar, escritos, escribir, onError }) {
  return (
    <div>
      <PreguntaSiNo pregunta="¿Trabaja con bancos?" valor={estado.trabajaBancos} onCambio={(v) => cambiar("trabajaBancos", v)}>
        {estado.trabajaBancos === true && (
          <ListaNombres id="cv-bancos-nuevo" singular="banco" ejemplo="Nombre de un banco" nombres={estado.bancos} onCambio={(l) => cambiar("bancos", l)} texto={escritos.bancos} onTexto={(t) => escribir("bancos", t)} onError={onError} />
        )}
      </PreguntaSiNo>
      <PreguntaSiNo pregunta="¿Trabaja con financieras?" valor={estado.trabajaFinancieras} onCambio={(v) => cambiar("trabajaFinancieras", v)}>
        {estado.trabajaFinancieras === true && (
          <ListaNombres
            id="cv-financieras-nuevo"
            singular="financiera"
            ejemplo="Nombre de una financiera"
            nombres={estado.financieras}
            onCambio={(l) => cambiar("financieras", l)}
            texto={escritos.financieras}
            onTexto={(t) => escribir("financieras", t)}
            onError={onError}
          />
        )}
      </PreguntaSiNo>
      <PreguntaOpciones
        pregunta="Tipos de cuota"
        opciones={TIPOS}
        valor={estado.tiposCuota ?? SIN_DEFINIR}
        onCambio={(v) => cambiar("tiposCuota", v === SIN_DEFINIR ? null : v)}
        deADos
      />
    </div>
  );
}

function CamposMedios({ estado, cambiar, escritos, escribir, onError }) {
  return (
    <div>
      <PreguntaSiNo pregunta="¿Acepta tarjetas?" valor={estado.aceptaTarjetas} onCambio={(v) => cambiar("aceptaTarjetas", v)}>
        {estado.aceptaTarjetas === true && (
          <ListaNombres id="cv-tarjetas-nuevo" singular="tarjeta" ejemplo="Visa" nombres={estado.tarjetas} onCambio={(l) => cambiar("tarjetas", l)} texto={escritos.tarjetas} onTexto={(t) => escribir("tarjetas", t)} onError={onError} />
        )}
      </PreguntaSiNo>
      <PreguntaSiNo pregunta="¿Acepta cheques?" valor={estado.aceptaCheques} onCambio={(v) => cambiar("aceptaCheques", v)}>
        {estado.aceptaCheques === true && (
          <ListaNombres id="cv-cheques-nuevo" singular="cheque" ejemplo="Al día" nombres={estado.cheques} onCambio={(l) => cambiar("cheques", l)} texto={escritos.cheques} onTexto={(t) => escribir("cheques", t)} onError={onError} />
        )}
      </PreguntaSiNo>
      <PreguntaSiNo pregunta="¿Acepta efectivo?" valor={estado.aceptaEfectivo} onCambio={(v) => cambiar("aceptaEfectivo", v)} />
      <PreguntaSiNo pregunta="¿Acepta transferencia?" valor={estado.aceptaTransferencia} onCambio={(v) => cambiar("aceptaTransferencia", v)} />
      <PreguntaSiNo pregunta="¿Acepta dólares?" valor={estado.aceptaDolares} onCambio={(v) => cambiar("aceptaDolares", v)} />
    </div>
  );
}

function CamposGarantia({ estado, cambiar, cambiarOpcionGarantia }) {
  return (
    <div>
      <PreguntaSiNo pregunta="¿Da garantía propia?" valor={estado.garantia} onCambio={cambiarOpcionGarantia}>
        {estado.garantia !== null && (
          <p id="cv-garantia-ayuda" className="text-xs text-muted-foreground">
            Vale para los usados: los 0 km llevan la garantía de fábrica.
            {estado.garantia === false && " Si lo dejás vacío, el bot dice que la garantía la explica el asesor."}
          </p>
        )}
        {estado.garantia === false && <CampoRespuestaGarantia valor={estado.garantiaDetalle} onCambio={(v) => cambiar("garantiaDetalle", v)} ayudaId="cv-garantia-ayuda" />}
        {estado.garantia === true && (
          <CampoDetalle
            id="cv-garantia-detalle"
            etiqueta="Detalle de la garantía"
            ejemplo="3 meses de motor y caja"
            valor={estado.garantiaDetalle}
            onCambio={(v) => cambiar("garantiaDetalle", v)}
          />
        )}
      </PreguntaSiNo>
      <PreguntaSiNo pregunta="¿Recibe usados como parte de pago?" valor={estado.recibeUsados} onCambio={(v) => cambiar("recibeUsados", v)}>
        {estado.recibeUsados === true && (
          <CampoDetalle id="cv-usados-detalle" etiqueta="Detalle de los usados" ejemplo="autos y camionetas; motos no" valor={estado.usadosDetalle} onCambio={(v) => cambiar("usadosDetalle", v)} />
        )}
      </PreguntaSiNo>
    </div>
  );
}

const CAMPOS_DE_LA_PARTE = { financiacion: CamposFinanciacion, medios: CamposMedios, garantia: CamposGarantia };

// Las tres partes de condiciones de venta comparten el mismo `tema`: cada una muestra solo sus campos.
export function TarjetaCondiciones({ tema, parte }) {
  const { cargando, errorCarga, reintentar, guardar, avisar } = tema;
  const Campos = CAMPOS_DE_LA_PARTE[parte];

  function enviar(e) {
    e.preventDefault();
    guardar();
  }

  return (
    <form id={ID_FORMULARIO} onSubmit={enviar}>
      {errorCarga ? (
        <ErrorDeCarga mensaje={errorCarga} onReintentar={reintentar} />
      ) : (
        <fieldset disabled={cargando} className="min-w-0">
          <Campos {...tema} onError={(mensaje) => avisar(mensaje, parte)} />
        </fieldset>
      )}
    </form>
  );
}
