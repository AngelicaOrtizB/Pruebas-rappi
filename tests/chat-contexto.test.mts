// Pruebas de la detección de fecha/hora del chat
import { test } from "node:test";
import assert from "node:assert/strict";
import { contextoPregunta } from "../src/lib/availability.ts";

test("pregunta con fecha y hora → detalle minuto a minuto de esa ventana", () => {
  const c = contextoPregunta("¿Qué pasó el 9 de febrero a las 20:45?");
  assert.match(c, /Detalle por minuto del 2026-02-09/);
  assert.match(c, /\n20:45 \| /);
  assert.ok(c.split("\n").length <= 302, "máximo ~300 filas");
});

test("formatos alternativos: '10/2 a las 3:30 pm' y '8 feb'", () => {
  assert.match(contextoPregunta("y el 10/2 a las 3:30 pm"), /2026-02-10.*15:30/);
  assert.match(contextoPregunta("¿cómo estuvo el 8 feb?"), /Detalle del 2026-02-08 en bloques de 15 min/);
});

test("pregunta general → sin detalle extra", () => {
  assert.equal(contextoPregunta("¿A qué hora hay más tiendas disponibles?"), "");
});

test("fecha fuera del rango de datos → sin detalle (no inventa)", () => {
  assert.equal(contextoPregunta("¿qué pasó el 20 de marzo a las 10:00?"), "");
});
