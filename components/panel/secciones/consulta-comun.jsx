"use client";

import { Car, Tag, Landmark, BellRing } from "lucide-react";
import { fechaDeConsulta } from "@/lib/fecha-consulta";
import { textoDelTitular } from "@/lib/credito-titular";
import { combinadorClases as cn } from "@/lib/utilidades";
import { Insignia } from "../ui/insignia";

// Piezas de una consulta que comparten la fila de la lista, la cabecera de la charla y la ficha del celular.

// Semáforo del BCRA del cliente: SOLO INFORMATIVO para el asesor (no cambia la
// temperatura). Rojo no descarta la consulta: sugiere cómo armarle la operación.
const SEMAFORO = {
  verde: { variante: "exito", texto: "BCRA al día", sugerencia: "Financiación normal." },
  amarillo: { variante: "alerta", texto: "BCRA atraso leve", sugerencia: "Proponé más anticipo o consultá con la prendaria." },
  rojo: { variante: "peligro", texto: "BCRA con atrasos", sugerencia: "Ofrecé contado, más anticipo, garante o financiación propia. No lo descartes." },
  sin_datos: { variante: "neutral", texto: "BCRA sin historial", sugerencia: "No es mala señal: pedí recibo o garante." },
};
const SIN_VERIFICAR = { variante: "neutral", texto: "BCRA sin verificar", sugerencia: "No se pudo consultar al BCRA." };

export function SemaforoCredito({ credito }) {
  if (!credito) return null;
  const info = credito.estado === "ok" ? SEMAFORO[credito.semaforo] : SIN_VERIFICAR;
  if (!info) return null;
  const consultado = new Date(credito.fecha).toLocaleDateString("es-AR");
  // Se consulta aunque la ficha no tenga DNI: el asesor verifica en persona que el nombre sea el de quien escribió.
  // Si el CUIL es de otra persona (esposa, papá...), el nombre del BCRA se compara con esa persona, no con quien escribió.
  const deQuien = textoDelTitular(credito.titular);
  const verificar = !credito.titular ? "verificá que sea quien escribió" : credito.titular === "otra persona" ? "verificá que sea la persona que hace el trámite" : `verificá que sea su ${credito.titular}`;
  const aNombre = credito.nombre ? ` A nombre de ${credito.nombre}: ${verificar}.` : "";
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Insignia variante={info.variante} title={`${info.sugerencia}${aNombre} Consultado el ${consultado}. Solo informativo.`}>
        <Landmark className="w-3 h-3" /> {info.texto}
      </Insignia>
      {credito.nombre && <span className="text-[10px] text-muted-foreground">a nombre de {credito.nombre}</span>}
      {deQuien && <span className="text-[10px] text-muted-foreground">{deQuien}</span>}
    </span>
  );
}

// Qué pasó con la consulta después de Avanzar. Una seña convertida sin trámite es la
// de un auto en consignación que ya se vendió.
function estadoDeAvance({ tipo, estado }) {
  if (estado === "vendido" || (tipo === "sena" && estado === "convertida")) return { variante: "exito", texto: "Vendido" };
  if (tipo === "tramite") return { variante: "info", texto: "En trámite" };
  if (estado === "vencida") return { variante: "alerta", texto: "Seña vencida" };
  return { variante: "info", texto: "Señado" };
}

export function InsigniaAvance({ avance }) {
  if (!avance) return null;
  const { variante, texto } = estadoDeAvance(avance);
  return <Insignia variante={variante}>{texto}</Insignia>;
}

// Aviso del agente con IA para el vendedor: lo derivó o acordó una visita.
export function AvisoVendedor({ aviso }) {
  if (!aviso) return null;
  return (
    <span className="mt-1 inline-flex items-start gap-1.5 text-xs font-medium text-amber-600">
      <BellRing className="w-3.5 h-3.5 shrink-0 mt-px" />
      <span className="break-words">{aviso.motivo || "Requiere un vendedor"}</span>
    </span>
  );
}

export function tituloConsulta(c) {
  if (c.vehiculo) return `${c.vehiculo.marca} ${c.vehiculo.modelo}${c.vehiculo.anio ? " " + c.vehiculo.anio : ""}`;
  if (c.tipoLead === "venta") return "Quiere vender su vehículo";
  return "Consulta general";
}

export function datosDelCliente(c) {
  const { fecha, hora } = fechaDeConsulta(c.hora);
  return [c.nombre || "Sin nombre", c.telefonoLocal, fecha, hora].filter(Boolean).join(" · ");
}

export function Avatar({ consulta, tamano }) {
  const Icono = consulta.vehiculo ? Car : Tag;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground", tamano)} aria-hidden="true">
      <Icono className="h-1/2 w-1/2" />
    </span>
  );
}
