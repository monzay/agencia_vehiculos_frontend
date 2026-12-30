import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aFormulario,
  aPayload,
  apagarCortado,
  copiarLunes,
  prenderCortado,
  resumenHorarios,
  textoDelDia,
  validarHorarios,
} from "./horarios.js";

test("al prender cortado, el día se parte a las 13 y a las 16", () => {
  const dia = { abierto: true, apertura: "08:00", cierre: "21:00", cortado: false };
  const resultado = prenderCortado(dia);
  assert.equal(resultado.apertura, "08:00");
  assert.equal(resultado.cierre, "13:00");
  assert.equal(resultado.apertura_2, "16:00");
  assert.equal(resultado.cierre_2, "21:00");
  assert.equal(resultado.cortado, true);
  assert.equal(dia.cierre, "21:00");
});

test("al apagar cortado, el día vuelve a ser corrido de punta a punta", () => {
  const dia = {
    abierto: true,
    apertura: "08:00",
    cierre: "13:00",
    cortado: true,
    apertura_2: "16:00",
    cierre_2: "21:00",
  };
  const resultado = apagarCortado(dia);
  assert.equal(resultado.apertura, "08:00");
  assert.equal(resultado.cierre, "21:00");
  assert.equal(resultado.cortado, false);
  assert.ok(!resultado.apertura_2);
  assert.ok(!resultado.cierre_2);
});

test("el panel rechaza una segunda franja que se pisa con la primera", () => {
  const semana = (lunes) =>
    aFormulario([{ dia: 1, abierto: true, apertura: "08:00", cierre: lunes.cierre, apertura_2: lunes.apertura_2, cierre_2: "21:00" }]);

  const pisada = validarHorarios(semana({ cierre: "13:00", apertura_2: "12:00" }));
  assert.match(pisada, /lunes/i);

  assert.equal(validarHorarios(semana({ cierre: "13:00", apertura_2: "16:00" })), null);
});

test("solo los días cortados mandan la segunda franja", () => {
  const mapa = aFormulario([
    { dia: 1, abierto: true, apertura: "08:00", cierre: "13:00", apertura_2: "16:00", cierre_2: "21:00" },
    { dia: 2, abierto: true, apertura: "09:00", cierre: "18:00", apertura_2: null, cierre_2: null },
    { dia: 3, abierto: false, apertura: null, cierre: null, apertura_2: null, cierre_2: null },
  ]);
  const payload = aPayload(mapa);
  const porDia = (dia) => payload.find((d) => d.dia === dia);

  assert.equal(porDia(1).apertura_2, "16:00");
  assert.equal(porDia(1).cierre_2, "21:00");
  assert.equal(porDia(2).apertura_2, null);
  assert.equal(porDia(2).cierre_2, null);
  assert.deepEqual(porDia(3), {
    dia: 3,
    abierto: false,
    apertura: null,
    cierre: null,
    apertura_2: null,
    cierre_2: null,
  });
});

test("un día cortado se muestra con las dos franjas", () => {
  const texto = textoDelDia({
    abierto: true,
    apertura: "08:00",
    cierre: "13:00",
    apertura_2: "16:00",
    cierre_2: "21:00",
  });
  assert.equal(texto, "08:00 - 13:00 y 16:00 - 21:00");
});

test("un día corrido y uno cerrado se muestran como antes", () => {
  assert.equal(textoDelDia({ abierto: true, apertura: "09:00", cierre: "18:00" }), "09:00 - 18:00");
  assert.equal(textoDelDia({ abierto: false, apertura: null, cierre: null }), "Cerrado");
});

test("el panel rechaza una hora que no es HH:MM", () => {
  const lunes = (dia) => aFormulario([{ dia: 1, abierto: true, apertura: "08:00", cierre: "21:00", ...dia }]);

  assert.match(validarHorarios(lunes({ apertura: "8:00" })), /lunes/i);
  assert.match(
    validarHorarios(lunes({ cierre: "13:00", apertura_2: "16h", cierre_2: "21:00" })),
    /lunes/i,
  );
  assert.equal(validarHorarios(lunes({})), null);
});

const corrido = (apertura, cierre) => ({ abierto: true, apertura, cierre, cortado: false, apertura_2: "", cierre_2: "" });
const cerrado = { abierto: false, apertura: "09:00", cierre: "18:00", cortado: false, apertura_2: "", cierre_2: "" };
const cortadoDe = { abierto: true, apertura: "08:00", cierre: "13:00", cortado: true, apertura_2: "16:00", cierre_2: "21:00" };

test("copiarLunes pasa el lunes completo a martes–viernes sin tocar el fin de semana", () => {
  const mapa = { 1: cortadoDe, 2: corrido("09:00", "18:00"), 3: cerrado, 4: cerrado, 5: corrido("10:00", "12:00"), 6: corrido("09:00", "13:00"), 0: cerrado };
  const copia = JSON.stringify(mapa);

  const resultado = copiarLunes(mapa);

  for (const dia of [1, 2, 3, 4, 5]) assert.deepEqual(resultado[dia], cortadoDe);
  assert.deepEqual(resultado[6], mapa[6]);
  assert.deepEqual(resultado[0], mapa[0]);
  assert.notEqual(resultado[2], resultado[1]);
  assert.equal(JSON.stringify(mapa), copia);
});

test("copiarLunes con el lunes cerrado cierra de martes a viernes", () => {
  const mapa = { 1: cerrado, 2: corrido("09:00", "18:00"), 3: cortadoDe, 4: cerrado, 5: corrido("09:00", "18:00"), 6: corrido("09:00", "13:00"), 0: cerrado };

  const resultado = copiarLunes(mapa);

  for (const dia of [2, 3, 4, 5]) assert.equal(resultado[dia].abierto, false);
  assert.deepEqual(resultado[6], mapa[6]);
});

test("resumenHorarios agrupa los días seguidos con el mismo horario", () => {
  const mapa = { 1: corrido("09:00", "18:00"), 2: corrido("09:00", "18:00"), 3: corrido("09:00", "18:00"), 4: corrido("09:00", "18:00"), 5: corrido("09:00", "18:00"), 6: corrido("09:00", "13:00"), 0: cerrado };
  assert.equal(resumenHorarios(mapa), "Lun a vie 9:00–18:00 · Sáb 9:00–13:00");
});

test("resumenHorarios muestra el corte, los días sueltos y la semana cerrada", () => {
  const cortes = { 1: cortadoDe, 2: cortadoDe, 3: cerrado, 4: corrido("08:00", "20:00"), 5: cerrado, 6: cerrado, 0: corrido("10:00", "12:00") };
  assert.equal(resumenHorarios(cortes), "Lun y mar 8:00–13:00 y 16:00–21:00 · Jue 8:00–20:00 · Dom 10:00–12:00");

  const toda = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, cerrado]));
  assert.equal(resumenHorarios(toda), "Cerrado toda la semana");
});
