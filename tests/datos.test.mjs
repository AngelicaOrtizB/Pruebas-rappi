// Pruebas de la limpieza de datos: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const summary = JSON.parse(fs.readFileSync("data/summary.json", "utf8"));
const filas = fs.readFileSync("data/availability_1min.csv", "utf8").trim().split("\n");
const [header, ...datos] = filas;

test("el CSV por minuto tiene las columnas esperadas", () => {
  assert.equal(header, "timestamp,avg,min,max,samples");
});

test("se procesaron todas las mediciones (67.141 puntos de 10 s, 11.209 minutos)", () => {
  assert.equal(summary.puntos_10s, 67141);
  assert.equal(datos.length, 11209);
  const muestras = datos.reduce((a, l) => a + Number(l.split(",")[4]), 0);
  assert.equal(muestras, summary.puntos_10s, "la suma de muestras por minuto = total de puntos");
});

test("rango de fechas correcto en hora Bogotá", () => {
  assert.equal(summary.rango.desde, "2026-02-01T06:11:20");
  assert.equal(summary.rango.hasta, "2026-02-11T15:00:00");
  assert.ok(datos.every((l) => l.slice(16, 25) === ":00-05:00"), "todas las horas en -05:00");
});

test("timestamps ordenados y sin duplicados", () => {
  const ts = datos.map((l) => l.split(",")[0]);
  for (let i = 1; i < ts.length; i++) assert.ok(ts[i] > ts[i - 1], `desorden o duplicado en ${ts[i]}`);
});

test("valores coherentes: min ≤ promedio ≤ max, sin negativos", () => {
  for (const l of datos) {
    const [t, avg, min, max, n] = l.split(",").map((x, i) => (i ? Number(x) : x));
    assert.ok(min >= 0 && min <= avg && avg <= max, `incoherente en ${t}`);
    assert.ok(n >= 1 && n <= 6, `muestras fuera de rango en ${t}`);
  }
});

test("KPIs globales coinciden con lo verificado", () => {
  assert.equal(summary.maximo.valor, 6198472);
  assert.equal(summary.maximo.timestamp, "2026-02-06T16:01:10");
  assert.equal(summary.promedio, 3208767);
  assert.equal(summary.promedio_por_dia.length, 11);
  assert.equal(summary.promedio_por_hora.length, 19, "sin datos entre ~01 y 05 h (cierre)");
});

test("caídas anómalas: cumplen el criterio y excluyen el cierre nocturno", () => {
  assert.equal(summary.caidas_anomalas.length, 9);
  for (const c of summary.caidas_anomalas) {
    const hh = c.peor_minuto.slice(11, 16);
    assert.ok(!(hh >= "23:00" || hh < "06:30"), `caída en horario de cierre: ${c.peor_minuto}`);
    assert.ok(c.peor_pct <= -5);
  }
  const peor = [...summary.caidas_anomalas].sort((a, b) => a.cambio_pct - b.cambio_pct)[0];
  assert.equal(peor.inicio, "2026-02-10T15:24");
});
