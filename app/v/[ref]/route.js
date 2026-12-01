import { NextResponse } from "next/server";
import { destinoDelQr } from "@/lib/qr";

// Link que lleva el QR impreso en cada auto: `/v/13`. Es corto a propósito (el QR
// queda con menos puntos) y no se muestra en ningún lado: solo se llega leyendo el QR.
// Redirige con cualquier ref; la ficha se encarga de mostrar lo que corresponda.
export async function GET(request, { params }) {
  const { ref } = await params;
  return NextResponse.redirect(new URL(destinoDelQr(ref), request.url));
}
