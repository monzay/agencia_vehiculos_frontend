"use client";

import { usePathname } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";

// El chat no carga la analítica: su CSP no permite scripts de terceros.
export function Analitica() {
  const ruta = usePathname();
  if (ruta === "/chat" || ruta?.startsWith("/chat/")) return null;
  return <Analytics />;
}
