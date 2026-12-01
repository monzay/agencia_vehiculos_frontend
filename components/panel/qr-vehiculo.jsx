"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { sitioDelQr, urlDelQr, nombreArchivoQr, etiquetaQr } from "@/lib/qr";

const ANCHO_PNG = 1200;
const ALTO_ETIQUETA = 140;
const OPCIONES_QR = { errorCorrectionLevel: "M", margin: 4 };

// QR de un auto para pegar en el vehículo: vista previa, descarga en PNG y avisos.
// La dirección se calcula en el cliente (necesita window.location).
function QrVehiculo({ vehiculo }) {
  const [datos, setDatos] = useState(null); // { sitio, esPrueba, url, vistaPrevia }

  useEffect(() => {
    let activo = true;
    const { sitio, esPrueba } = sitioDelQr(process.env.NEXT_PUBLIC_SITE_URL, window.location.origin);
    const url = urlDelQr(vehiculo.ref, sitio);
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(url, { ...OPCIONES_QR, width: 280 }))
      .then((vistaPrevia) => { if (activo) setDatos({ sitio, esPrueba, url, vistaPrevia }); })
      .catch(() => { if (activo) setDatos({ sitio, esPrueba, url, vistaPrevia: null }); });
    return () => { activo = false; };
  }, [vehiculo.ref]);

  async function descargar() {
    if (!datos) return;
    const QRCode = await import("qrcode");
    const canvas = document.createElement("canvas");
    canvas.width = ANCHO_PNG;
    canvas.height = ANCHO_PNG + ALTO_ETIQUETA;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // El QR ocupa 1200×1200 con su margen blanco; la etiqueta va en la franja de abajo.
    const qr = document.createElement("canvas");
    await QRCode.toCanvas(qr, datos.url, { ...OPCIONES_QR, width: ANCHO_PNG });
    ctx.drawImage(qr, 0, 0, ANCHO_PNG, ANCHO_PNG);

    ctx.fillStyle = "#000000";
    ctx.font = "bold 56px Arial, Helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(etiquetaQr(vehiculo), ANCHO_PNG / 2, ANCHO_PNG + ALTO_ETIQUETA / 2, ANCHO_PNG - 80);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const enlace = document.createElement("a");
    const direccion = URL.createObjectURL(blob);
    enlace.href = direccion;
    enlace.download = nombreArchivoQr(vehiculo);
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(direccion), 1000);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="w-[140px] h-[140px] shrink-0 rounded-md border border-border bg-white flex items-center justify-center">
        {datos?.vistaPrevia && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={datos.vistaPrevia}
            alt={`QR de ${vehiculo.brand} ${vehiculo.model}`}
            width={140}
            height={140}
            className="w-full h-full"
          />
        )}
      </div>
      <div className="flex flex-col gap-2 min-w-0">
        <button
          type="button"
          onClick={descargar}
          disabled={!datos}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm text-foreground hover:bg-secondary/40 disabled:opacity-50 w-fit"
        >
          <Download className="w-4 h-4" /> Descargar QR
        </button>
        <p className="text-sm text-muted-foreground">Escaneos del QR: {vehiculo.escaneosQr ?? 0}</p>
        {datos?.esPrueba && (
          <p className="text-xs text-amber-500">
            QR de prueba: apunta a {datos.sitio}. No sirve para pegar en un auto.
          </p>
        )}
        {!vehiculo.disponible && (
          <p className="text-xs text-amber-500">
            Todavía no está publicado: hasta que lo publiques, el QR muestra &apos;Vehículo no encontrado&apos;
          </p>
        )}
      </div>
    </div>
  );
}

export { QrVehiculo };
