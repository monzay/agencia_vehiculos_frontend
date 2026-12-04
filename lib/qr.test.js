import { test } from "node:test";
import assert from "node:assert/strict";
import {
  destinoDelQr,
  sitioDelQr,
  urlDelQr,
  nombreArchivoQr,
  etiquetaQr,
  origenDeLaVisita,
  origenParaRegistrar,
  textoDeLaSituacion,
} from "./qr.js";

// qr-por-vehiculo: funciones puras del QR de cada auto.

test("destinoDelQr lleva la ref 13 a /catalogo/13?origen=qr", () => {
  assert.equal(destinoDelQr("13"), "/catalogo/13?origen=qr");
  assert.equal(destinoDelQr(13), "/catalogo/13?origen=qr");
});

test("destinoDelQr codifica la ref", () => {
  assert.equal(destinoDelQr("A 1"), "/catalogo/A%201?origen=qr");
});

test("urlDelQr usa el sitio cargado y no deja barra doble", () => {
  assert.equal(urlDelQr("13", "https://www.ortegaautomotores.com/"), "https://www.ortegaautomotores.com/v/13");
  assert.equal(urlDelQr("13", "https://www.ortegaautomotores.com"), "https://www.ortegaautomotores.com/v/13");
  assert.equal(urlDelQr("A 1", "https://www.ortegaautomotores.com/"), "https://www.ortegaautomotores.com/v/A%201");
});

test("sitioDelQr cae en la dirección del panel y marca localhost como prueba", () => {
  // Con la variable cargada gana la variable, sin barra final.
  assert.deepEqual(
    sitioDelQr("https://www.ortegaautomotores.com/", "http://localhost:3000"),
    { sitio: "https://www.ortegaautomotores.com", esPrueba: false }
  );
  // Sin variable (undefined, vacía o solo espacios) se usa la dirección del panel.
  for (const vacia of [undefined, "", "   "]) {
    assert.deepEqual(
      sitioDelQr(vacia, "http://localhost:3000"),
      { sitio: "http://localhost:3000", esPrueba: true }
    );
  }
  assert.deepEqual(
    sitioDelQr("", "http://127.0.0.1:3000/"),
    { sitio: "http://127.0.0.1:3000", esPrueba: true }
  );
  assert.deepEqual(
    sitioDelQr("", "https://panel.ortegaautomotores.com"),
    { sitio: "https://panel.ortegaautomotores.com", esPrueba: false }
  );
});

test("nombreArchivoQr: minúsculas, sin acentos y con guiones", () => {
  assert.equal(
    nombreArchivoQr({ ref: "13", brand: "Citroën", model: "C4 Lounge", year: 2019 }),
    "qr-ref-13-citroen-c4-lounge-2019.png"
  );
  // Símbolos y espacios repetidos no dejan guiones dobles ni sobrantes.
  assert.equal(
    nombreArchivoQr({ ref: "7", brand: "Peugeot", model: "208 / GT  (Line)", year: 2021 }),
    "qr-ref-7-peugeot-208-gt-line-2021.png"
  );
});

test("etiquetaQr no incluye el precio", () => {
  const auto = { ref: "13", brand: "Toyota", model: "Hilux", year: 2020, precio: 35000000, price: 35000000 };
  const etiqueta = etiquetaQr(auto);
  assert.equal(etiqueta, "Ref 13 · Toyota Hilux 2020");
  assert.ok(!etiqueta.includes("35"));
  assert.ok(!etiqueta.includes("$"));
});

test("origenDeLaVisita: solo qr cuenta como QR", () => {
  assert.equal(origenDeLaVisita("qr"), "qr");
  for (const otro of [undefined, "", "facebook", "QR", ["qr"], null]) {
    assert.equal(origenDeLaVisita(otro), undefined);
  }
});

test("textoDeLaSituacion da el título de cada estado", () => {
  assert.equal(textoDeLaSituacion("senado").titulo, "Este auto está señado");
  assert.equal(textoDeLaSituacion("en_tramite").titulo, "Este auto está en trámite");
  assert.equal(textoDeLaSituacion("vendido").titulo, "Este auto ya se vendió");
  assert.equal(textoDeLaSituacion("no_disponible").titulo, "Vehículo no encontrado");
});

// Un almacén falso con la forma de sessionStorage.
const almacenFalso = () => {
  const datos = new Map();
  return { getItem: (k) => (datos.has(k) ? datos.get(k) : null), setItem: (k, v) => void datos.set(k, String(v)) };
};

test("origenParaRegistrar: la primera vez por QR cuenta como qr", () => {
  assert.equal(origenParaRegistrar("qr", "15", almacenFalso()), "qr");
});

test("origenParaRegistrar: volver a la misma ficha con atrás ya no cuenta otro escaneo", () => {
  const almacen = almacenFalso();
  assert.equal(origenParaRegistrar("qr", "15", almacen), "qr");
  assert.equal(origenParaRegistrar("qr", "15", almacen), undefined);
});

test("origenParaRegistrar: otro auto escaneado en la misma pestaña sí cuenta", () => {
  const almacen = almacenFalso();
  assert.equal(origenParaRegistrar("qr", "15", almacen), "qr");
  assert.equal(origenParaRegistrar("qr", "16", almacen), "qr");
});

test("origenParaRegistrar: sin origen qr es una visita común y no marca nada", () => {
  const almacen = almacenFalso();
  assert.equal(origenParaRegistrar(undefined, "15", almacen), undefined);
  assert.equal(origenParaRegistrar("otro", "15", almacen), undefined);
  assert.equal(origenParaRegistrar("qr", "15", almacen), "qr");
});

test("origenParaRegistrar: sin almacén o con almacén que falla cuenta como qr", () => {
  assert.equal(origenParaRegistrar("qr", "15", undefined), "qr");
  const roto = {
    getItem: () => {
      throw new Error("bloqueado");
    },
    setItem: () => {
      throw new Error("bloqueado");
    },
  };
  assert.equal(origenParaRegistrar("qr", "15", roto), "qr");
});
