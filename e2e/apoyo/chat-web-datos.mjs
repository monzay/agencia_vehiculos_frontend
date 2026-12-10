import { randomBytes } from "node:crypto";

// Siembra y limpieza de la prueba de privacidad del chat web, contra la base local. Cada dato que crea
// queda anotado y `limpiar()` borra físicamente solo esos ids (son datos de prueba con sello propio).

const BACKEND = new URL("../../../backend/", import.meta.url);
const DIAS_MS = 24 * 60 * 60 * 1000;

export const TEXTO_JOSE = "¡Hola! Soy José, de Ortega Automotores 👋 ¿Qué te gustaría saber?";

/** El teléfono de la ficha (10 dígitos) escrito con formato, como lo escribiría el cliente: 388 512-9241. */
export const telefonoCompleto = (telefono) => {
  const t = String(telefono);
  return `${t.slice(0, 3)} ${t.slice(3, 6)}-${t.slice(6)}`;
};

/** Un número con formato que no es el de la ficha (cambia el último dígito). */
export const telefonoEquivocado = (telefono) => {
  const t = String(telefono);
  return telefonoCompleto(t.slice(0, -1) + ((Number(t.slice(-1)) + 1) % 10));
};

/** Un código con la forma de los reales (32 bytes en base64url = 43 caracteres) que no existe en la base. */
export const codigoInventado = () => randomBytes(32).toString("base64url");

/**
 * Prepara la siembra. Falla si la base no es la local.
 * @returns {Promise<{
 *   prisma: object,
 *   sello: string,
 *   crearCliente: (opciones?: { conTelefono?: boolean, vendedorId?: number|null }) => Promise<{ id: number, telefono: string|null, sesionId: number }>,
 *   crearAcceso: (clienteId: number, opciones?: { reclamado?: boolean, vencido?: boolean }) => Promise<string>,
 *   crearAsesor: () => Promise<{ vendedorId: number, token: string }>,
 *   limpiar: () => Promise<void>,
 * }>}
 */
export async function prepararDatos() {
  process.loadEnvFile(new URL(".env", BACKEND));
  if (new URL(process.env.DATABASE_URL).hostname !== "localhost") {
    throw new Error("Esta prueba solo corre contra la base local");
  }
  const { prisma } = await import(new URL("src/lib/prisma.js", BACKEND).href);
  const { crearCodigo } = await import(new URL("src/modulos/chat-web/dominio/enlace.js", BACKEND).href);
  const { firmarToken } = await import(new URL("src/lib/auth.js", BACKEND).href);

  const sello = `E2E-PRIV-${String(Date.now()).slice(-7)}`;
  const creados = { clientes: [], sesiones: [], accesos: [], vendedores: [], usuarios: [] };
  let contador = 0;

  /** Un cliente con teléfono inventado (o sin él), su charla con José y su consulta. */
  async function crearCliente({ conTelefono = true, vendedorId = null } = {}) {
    contador += 1;
    const telefono = conTelefono ? String(3881000000 + (Number(String(Date.now()).slice(-6)) % 10000) * 100 + contador) : null;
    const cliente = await prisma.clientes.create({ data: { nombre: `${sello} ${contador}`, telefono, canal: "whatsapp" } });
    creados.clientes.push(cliente.id);
    if (telefono) await prisma.cliente_canales.create({ data: { cliente_id: cliente.id, canal: "whatsapp", identificador: `54${telefono}` } });
    const sesion = await prisma.chat_estado.create({ data: { cliente_id: cliente.id, sesion_inicio: new Date(), vendedor_id: vendedorId } });
    creados.sesiones.push(sesion.id);
    await prisma.historial_mensajes.create({
      data: { cliente_id: cliente.id, direccion: "saliente", mensaje: TEXTO_JOSE, paso_nodo: "agente_ia", canal: "whatsapp" },
    });
    return { id: cliente.id, telefono, sesionId: sesion.id };
  }

  /** Un enlace para el cliente; devuelve el código (la base solo guarda su hash). */
  async function crearAcceso(clienteId, { reclamado = false, vencido = false } = {}) {
    const { codigo, hash } = crearCodigo();
    const ahora = Date.now();
    const acceso = await prisma.chat_web_accesos.create({
      data: {
        cliente_id: clienteId,
        token_hash: hash,
        reclamado_at: reclamado ? new Date(ahora - DIAS_MS) : null,
        vence_at: new Date(vencido ? ahora - DIAS_MS : ahora + 30 * DIAS_MS),
      },
    });
    creados.accesos.push(acceso.id);
    return codigo;
  }

  /** Un asesor de prueba (ficha + usuario) con su token del panel. */
  async function crearAsesor() {
    const ficha = await prisma.vendedores.create({ data: { nombre: `${sello} asesor` } });
    creados.vendedores.push(ficha.id);
    const usuario = await prisma.usuarios.create({
      data: { nombre: `${sello} usuario`, email: `${sello.toLowerCase()}@example.com`, password_hash: "x", rol: "asesor", vendedor_id: ficha.id },
      select: { id: true, rol: true, nombre: true },
    });
    creados.usuarios.push(usuario.id);
    return { vendedorId: ficha.id, token: firmarToken(usuario) };
  }

  async function limpiar() {
    try {
      const clientes = { in: creados.clientes };
      await prisma.historial_mensajes.deleteMany({ where: { cliente_id: clientes } });
      await prisma.chat_web_accesos.deleteMany({ where: { cliente_id: clientes } });
      await prisma.cliente_canales.deleteMany({ where: { cliente_id: clientes } });
      await prisma.chat_estado.deleteMany({ where: { id: { in: creados.sesiones } } });
      await prisma.clientes.deleteMany({ where: { id: clientes } });
      await prisma.usuarios.deleteMany({ where: { id: { in: creados.usuarios } } });
      await prisma.vendedores.deleteMany({ where: { id: { in: creados.vendedores } } });
    } finally {
      await prisma.$disconnect();
    }
  }

  return { prisma, sello, crearCliente, crearAcceso, crearAsesor, limpiar };
}

const HORA_MS = 60 * 60 * 1000;
const CLAVES_CONFIG = ["chat_web_activo", "chat_web_desde", "whatsapp_solo_bot"];

/** Hace `horas` horas, como fecha. */
export const haceHoras = (horas) => new Date(Date.now() - horas * HORA_MS);

/**
 * Lo que necesita la prueba del panel además de `prepararDatos`: el admin que ya existe, mensajes con
 * canal y autor, usuarios con nombre propio y la configuración del chat web guardada para restaurarla.
 * `limpiar()` va ANTES del `limpiar()` de `prepararDatos` (que desconecta Prisma).
 * @param {Awaited<ReturnType<typeof prepararDatos>>} datos
 */
export async function prepararApoyoPanel(datos) {
  const { prisma, sello } = datos;
  const { firmarToken } = await import(new URL("src/lib/auth.js", BACKEND).href);
  const usuariosCreados = [];

  // El admin único de la base local: la prueba no crea otro.
  const admin = await prisma.usuarios.findFirst({
    where: { rol: "admin", activo: true, deleted_at: null },
    select: { id: true, rol: true, nombre: true },
  });
  if (!admin) throw new Error("La base local no tiene un admin activo");

  const filasOriginales = await prisma.configuracion.findMany({ where: { clave: { in: CLAVES_CONFIG } } });

  /** Un mensaje del historial. `canal` se omite para usar el valor por defecto de la base (los viejos). */
  async function sembrarMensaje(clienteId, { direccion, mensaje, canal, pasoNodo = null, usuarioId = null, hace = 0 }) {
    return prisma.historial_mensajes.create({
      data: {
        cliente_id: clienteId,
        direccion,
        mensaje,
        paso_nodo: pasoNodo,
        usuario_id: usuarioId,
        created_at: haceHoras(hace),
        ...(canal ? { canal } : {}),
      },
    });
  }

  /** El backend no lista las consultas "vacías" (sin auto, clasificación, pago ni puntos): la hace útil. */
  async function volverUtil(sesionId) {
    await prisma.chat_estado.update({ where: { id: sesionId }, data: { clasificacion: "CALIENTE", score: 10 } });
  }

  /** Un usuario asesor con el nombre dado (sin ficha: solo firma mensajes). */
  async function crearUsuarioConNombre(nombre) {
    const usuario = await prisma.usuarios.create({
      data: { nombre, email: `${sello.toLowerCase()}-${usuariosCreados.length}@example.com`, password_hash: "x", rol: "asesor" },
      select: { id: true },
    });
    usuariosCreados.push(usuario.id);
    return usuario.id;
  }

  async function ponerConfig(clave, valor) {
    await prisma.configuracion.upsert({ where: { clave }, update: { valor }, create: { clave, valor } });
  }

  /** Devuelve la configuración a como estaba: lo que no existía se borra (la tabla no tiene `deleted_at`). */
  async function restaurarConfig() {
    for (const clave of CLAVES_CONFIG) {
      const original = filasOriginales.find((f) => f.clave === clave);
      if (original) await ponerConfig(clave, original.valor);
      else await prisma.configuracion.deleteMany({ where: { clave } });
    }
  }

  async function limpiar() {
    await restaurarConfig();
    await prisma.usuarios.deleteMany({ where: { id: { in: usuariosCreados } } });
  }

  return { tokenAdmin: firmarToken(admin), volverUtil, sembrarMensaje, crearUsuarioConNombre, ponerConfig, restaurarConfig, limpiar };
}
