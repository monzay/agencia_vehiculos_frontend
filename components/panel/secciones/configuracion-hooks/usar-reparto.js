import { useState } from "react";
import { actualizarConfig, actualizarAsesor } from "@/lib/api";

export function usarReparto({ config, onConfig, asesores = [], onRecargar }) {
  const [guardandoReparto, setGuardandoReparto] = useState(false);
  const [guardandoAsesorId, setGuardandoAsesorId] = useState(null);
  const [errorReparto, setErrorReparto] = useState(null);

  const repartoActivo = config?.reparticion_equitativa !== false;
  // Se excluye la cuenta del admin: no entra al turno.
  const asesoresReparto = asesores.filter((a) => !a.esAdmin);
  const activosEnReparto = asesoresReparto.filter((a) => a.activo && a.recibeConsultas).length;

  async function alternarReparto() {
    setGuardandoReparto(true);
    setErrorReparto(null);
    try {
      onConfig?.(await actualizarConfig({ reparticion_equitativa: !repartoActivo }));
    } catch (err) {
      setErrorReparto(err.message || "No se pudo actualizar la repartición.");
    } finally {
      setGuardandoReparto(false);
    }
  }

  async function alternarAsesor(a) {
    setGuardandoAsesorId(a.id);
    setErrorReparto(null);
    try {
      await actualizarAsesor(a.id, { recibeConsultas: !a.recibeConsultas });
      await onRecargar?.();
    } catch (err) {
      setErrorReparto(err.message || "No se pudo actualizar el asesor.");
    } finally {
      setGuardandoAsesorId(null);
    }
  }

  return { repartoActivo, asesoresReparto, activosEnReparto, guardandoReparto, guardandoAsesorId, errorReparto, alternarReparto, alternarAsesor };
}
