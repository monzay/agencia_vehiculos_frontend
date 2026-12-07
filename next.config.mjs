/** @type {import('next').NextConfig} */

// Para ver el sitio desde el celular en la red de casa: DEV_HOST_RED es la IP de
// la PC (por ejemplo 192.168.100.27). Solo se usa en desarrollo; sin la variable
// no cambia nada.
const hostEnRed = process.env.NODE_ENV !== "production" ? process.env.DEV_HOST_RED : undefined;
const apiEnRedLocal = hostEnRed ? ` http://${hostEnRed}:4000` : "";

// CSP ESTRICTA para toda la app (panel, catálogo, financiación).
const cspEstricta = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  // En desarrollo, las fotos del Blob simulado salen del backend local (http://localhost:4000/api/dev/blob-simulado/...).
  `img-src 'self' data: blob: https:${process.env.NODE_ENV !== "production" ? ` http://localhost:4000${apiEnRedLocal}` : ""}`,
  "font-src 'self' data:",
  `connect-src 'self' https: http://localhost:4000${apiEnRedLocal}`,
  // El mapa de la portada es un iframe de Google Maps. Sin frame-src explícito
  // caería en default-src 'self' y quedaría bloqueado. Se listan solo los dos
  // orígenes que sirven el embed, no un https: abierto.
  "frame-src 'self' https://www.google.com https://maps.google.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

// CSP propia del chat (/chat y /chat/<código>): sin scripts de terceros ni la
// analítica, micrófono solo para el mismo sitio, fotos solo del Blob público.
const esDesarrollo = process.env.NODE_ENV !== "production";
const origenApi = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL).origin;
  } catch {
    return null;
  }
})();
const backendLocal = esDesarrollo ? ["http://localhost:4000", ...(hostEnRed ? [`http://${hostEnRed}:4000`] : [])] : [];
const origenesBackend = [...new Set([...(origenApi ? [origenApi] : []), ...backendLocal])];

const cspChat = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  // En desarrollo, las fotos del Blob simulado salen del backend local.
  `img-src ${["'self'", "data:", "blob:", "https://*.public.blob.vercel-storage.com", ...(esDesarrollo ? origenesBackend : [])].join(" ")}`,
  "font-src 'self' data:",
  `connect-src ${["'self'", ...origenesBackend].join(" ")}`,
  "media-src 'self' blob:",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

const headersChat = [
  { key: "Content-Security-Policy", value: cspChat },
  { key: "X-Robots-Tag", value: "noindex" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "X-Frame-Options", value: "DENY" },
];

const headersComunes = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig = {
  // `sharp` es un binario nativo (libvips). Si el bundler lo empaqueta, en el
  // runtime de Vercel no encuentra su .so y /api/blob/upload muere al importar,
  // antes de entrar al handler: la respuesta es el HTML de error 500 de Next y
  // el front revienta al hacer res.json(). Declarandolo externo, Next lo deja
  // como require() real y arrastra los binarios al bundle de la funcion.
  serverExternalPackages: ["sharp"],
  ...(hostEnRed ? { allowedDevOrigins: [hostEnRed] } : {}),
  // Declararlo externo no alcanza: el tracer de Vercel no sigue los .node/.so
  // de @img/* y quedan fuera del bundle de la funcion. Se incluyen a mano.
  outputFileTracingIncludes: {
    "/api/blob/upload": ["./node_modules/@img/**/*"],
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  async headers() {
    return [
      // CSP estricta y headers de seguridad para todo el sitio.
      { source: "/(.*)", headers: [{ key: "Content-Security-Policy", value: cspEstricta }, ...headersComunes] },
      // El chat: van DESPUÉS de la global porque en Next gana la última regla que pone el mismo encabezado.
      { source: "/chat", headers: headersChat },
      { source: "/chat/:path*", headers: headersChat },
    ];
  },
};

export default nextConfig;
