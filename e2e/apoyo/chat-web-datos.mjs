import { randomBytes } from "node:crypto";

// Siembra y limpieza de la prueba de privacidad del chat web, contra la base local. Cada dato que crea
// queda anotado y `limpiar()` borra físicamente solo esos ids (son datos de prueba con sello propio).

const BACKEND = new URL("../../../backend/", import.meta.url);
const DIAS_MS = 24 * 60 * 60 * 1000;

export const TEXTO_JOSE = "¡Hola! Soy José, de Ortega Automotores 👋 ¿Qué te gustaría saber?";

/** Los últimos 4 números del teléfono de la ficha. */
export const ultimos4 = (telefono) => String(telefono).slice(-4);

/** 4 números que no son los últimos 4 del teléfono. */
export const digitosEquivocados = (telefono) => String((Number(ultimos4(telefono)) + 1) % 10000).padStart(4, "0");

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
