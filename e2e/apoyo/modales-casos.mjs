// Cómo se abre cada modal del panel con la API simulada.
// Cada caso arranca de cero: carga la pantalla, va a su sección y lo abre.
import { irASeccion, visible } from "./modales-apoyo.mjs";
import { API_LEGAJOS, API_SENAS, API_FINANCIACIONES, API_ASESORES, API_CONSULTAS, ULTIMA_RESPUESTA } from "./datos-simulados.mjs";

export const API_DE_LOS_CASOS = { ...API_LEGAJOS, ...API_SENAS, ...API_FINANCIACIONES, ...API_ASESORES, ...API_CONSULTAS };

// El panel va dentro de otro <main>: el de adentro deja afuera el menú lateral.
const principal = (page) => page.locator("main main");
const enMain = (page, nombre) => principal(page).getByRole("button", { name: nombre });
const clic = (localizador) => localizador.click();

// Abre el legajo `indice` (0 = el primero de su lista) de la pestaña de modalidad.
async function abrirLegajo(page, pestana, titulo, indice) {
  await irASeccion(page, "Documentos");
  await page.getByRole("button", { name: pestana, exact: true }).click();
  await page.getByText(titulo).locator("visible=true").nth(indice).click();
  await page.getByRole("button", { name: "Editar trámite" }).waitFor();
}
const PARTE_DE_PAGO = ["Parte de pago o financiado", "Marca E2E Modelo E2E1 2019"];
const CONSIGNACION = ["Consignación", "Volkswagen Gol Trend 2018"];

const legajo = (pestana, titulo, indice) => (page) => abrirLegajo(page, pestana, titulo, indice);
const tramiteNuevo = (nombre) => async (page) => {
  await irASeccion(page, "Trámites");
  await clic(enMain(page, nombre).first());
};

export const CASOS = [
  { nombre: "importar lista", abrir: async (p) => { await irASeccion(p, "Vehículos"); await clic(p.getByRole("button", { name: "Importar lista" })); } },
  { nombre: "eliminar vehículo", abrir: async (p) => { await irASeccion(p, "Vehículos"); await clic(visible(p, 'button[title*="liminar"]')); } },
  { nombre: "detalle del vehículo", abrir: async (p) => { await irASeccion(p, "Vehículos"); await clic(visible(p, '[title="Ver detalle del vehículo"]')); } },
  { nombre: "asesor nuevo", abrir: async (p) => { await irASeccion(p, "Asesores"); await clic(p.getByRole("button", { name: /Nuevo asesor|Agregar/ }).first()); } },
  { nombre: "asesor editar", abrir: async (p) => { await irASeccion(p, "Asesores"); await clic(visible(p, '[title="Editar"]')); } },
  { nombre: "trámite nuevo: seña", abrir: tramiteNuevo(/^Seña El cliente/) },
  { nombre: "trámite nuevo: consignación", abrir: tramiteNuevo(/^Consignación/) },
  { nombre: "trámite nuevo: compra", abrir: tramiteNuevo(/^Compra de la agencia/) },
  { nombre: "trámite nuevo: contado", abrir: tramiteNuevo(/^Venta al contado/) },
  { nombre: "trámite nuevo: financiada", abrir: tramiteNuevo(/^Venta financiada/) },
  { nombre: "seña: editar", abrir: async (p) => { await irASeccion(p, "Señas"); await clic(visible(p, '[title="Editar"]')); } },
  {
    nombre: "editar trámite",
    abrir: async (p) => { await legajo(...PARTE_DE_PAGO, 0)(p); await clic(p.getByRole("button", { name: "Editar trámite" })); },
  },
  {
    nombre: "financiación del trámite",
    abrir: async (p) => { await legajo(...PARTE_DE_PAGO, 0)(p); await clic(enMain(p, "Financiación")); },
  },
  {
    nombre: "boleto: condiciones",
    abrir: async (p) => {
      await legajo(...PARTE_DE_PAGO, 0)(p);
      await clic(enMain(p, "Contrato").last());
      await clic(p.getByRole("button", { name: "Editar condiciones" }));
    },
  },
  {
    nombre: "contrato: condiciones",
    abrir: async (p) => {
      await legajo(...CONSIGNACION, 0)(p);
      await clic(enMain(p, "Contrato").last()); // la pestaña viene después del botón de imprimir
      await clic(p.getByRole("button", { name: "Cargar condiciones" }));
    },
  },
  {
    nombre: "papel: ver",
    abrir: async (p) => { await legajo(...PARTE_DE_PAGO, 0)(p); await clic(visible(p, "main main [role=button]")); },
  },
  {
    nombre: "papel: cargar",
    abrir: async (p) => { await legajo(...PARTE_DE_PAGO, 0)(p); await clic(visible(p, "main main button:has-text('Cargar')")); },
  },
  {
    nombre: "confirmar: cancelar trámite",
    abrir: async (p) => { await legajo(...PARTE_DE_PAGO, 0)(p); await clic(p.getByRole("button", { name: "Cancelar trámite" })); },
  },
  {
    nombre: "hito de la venta",
    abrir: async (p) => { await legajo(...PARTE_DE_PAGO, 1)(p); await clic(p.getByRole("button", { name: "Marcar entregado" })); },
  },
  {
    nombre: "publicar",
    abrir: async (p) => { await legajo(...CONSIGNACION, 0)(p); await clic(p.getByRole("button", { name: "Publicar", exact: true })); },
  },
  {
    nombre: "vender",
    abrir: async (p) => { await legajo(...CONSIGNACION, 1)(p); await clic(p.getByTitle("Se vendió: cierra la venta con su precio y fecha")); },
  },
  {
    nombre: "financiación: ver cuotas",
    abrir: async (p) => { await irASeccion(p, "Financiación"); await clic(visible(p, '[title="Ver cuotas"]')); },
  },
  {
    nombre: "financiación: editar",
    abrir: async (p) => { await irASeccion(p, "Financiación"); await clic(visible(p, '[title="Editar"]')); },
  },
  {
    nombre: "avanzar consulta",
    abrir: async (p) => {
      await irASeccion(p, "Consultas");
      await clic(p.getByText("Persona Simulada").locator("visible=true").first());
      const avanzar = p.getByRole("button", { name: "Avanzar" }).locator("visible=true").first();
      if (!(await avanzar.isVisible())) {
        await clic(p.getByRole("button", { name: "Más opciones" }));
        return clic(p.getByRole("menuitem", { name: "Avanzar" }));
      }
      await clic(avanzar);
    },
  },
  {
    // Diálogo a pantalla completa del celular: solo existe en anchos menores a 768.
    nombre: "ficha de la consulta",
    soloAngosto: true,
    abrir: async (p) => {
      await irASeccion(p, "Consultas");
      await clic(p.getByText("Persona Simulada").locator("visible=true").first());
      await clic(p.locator("[data-abre-ficha]"));
      await p.getByRole("dialog").waitFor();
    },
    // Con tantas respuestas la ficha se desplaza: a la última se tiene que llegar.
    verificar: async (p, expect) => {
      const ultima = p.getByRole("dialog").getByText(ULTIMA_RESPUESTA, { exact: true });
      await ultima.scrollIntoViewIfNeeded();
      await expect(ultima).toBeInViewport({ ratio: 0.9 });
    },
  },
];
