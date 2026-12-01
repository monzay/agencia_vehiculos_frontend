import { destinoDelQr } from "@/lib/qr";

// Link que lleva el QR impreso en cada auto: `/v/13`. Es corto a propósito (el QR
// queda con menos puntos) y no se muestra en ningún lado: solo se llega leyendo el QR.
// Redirige con cualquier ref; la ficha se encarga de mostrar lo que corresponda.
// La redirección es relativa: detrás de un proxy o túnel el host que ve el servidor
// puede no ser el del navegador, y el navegador la resuelve contra el que ve él.
export async function GET(request, { params }) {
  const { ref } = await params;
  return new Response(null, { status: 307, headers: { Location: destinoDelQr(ref) } });
}
