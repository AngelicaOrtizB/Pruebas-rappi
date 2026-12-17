import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { TIENDAS } from "./mock";

// ─────────────────────────────────────────────────────────────
// Capa de datos: lee el primer .csv/.json de /data (servidor).
// Si no hay archivo, usa datos de ejemplo generados desde mock.ts.
// ─────────────────────────────────────────────────────────────

export type Valor = string | number | null;
export type Fila = Record<string, Valor>;
export type Dataset = { nombre: string; filas: Fila[]; columnas: string[]; demo: boolean };

const DATA_DIR = path.join(process.cwd(), "data");

let cache: Dataset | null = null;

export function getDataset(): Dataset {
  if (cache) return cache;
  cache = cargar();
  return cache;
}

function cargar(): Dataset {
  let archivos: string[] = [];
  try {
    archivos = fs.readdirSync(DATA_DIR).filter((f) => /\.(csv|json)$/i.test(f)).sort();
  } catch {}
  if (!archivos.length) return mockDataset();

  const archivo = archivos[0];
  const raw = fs.readFileSync(path.join(DATA_DIR, archivo), "utf8").replace(/^﻿/, "");
  let filas: Fila[];
  if (archivo.toLowerCase().endsWith(".json")) {
    const json = JSON.parse(raw);
    const arr = Array.isArray(json) ? json : (Object.values(json).find(Array.isArray) as unknown[]) ?? [];
    filas = (arr as Record<string, unknown>[]).map(normalizar);
  } else {
    const res = Papa.parse<Record<string, string>>(raw, { header: true, skipEmptyLines: true, dynamicTyping: false });
    filas = res.data.map(normalizar);
  }
  const columnas = Array.from(new Set(filas.slice(0, 50).flatMap((f) => Object.keys(f))));
  return { nombre: archivo, filas, columnas, demo: false };
}

function normalizar(obj: Record<string, unknown>): Fila {
  const out: Fila = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = k.trim();
    if (v === null || v === undefined || v === "") out[key] = null;
    else if (typeof v === "number") out[key] = v;
    else if (typeof v === "object") out[key] = JSON.stringify(v);
    else {
      const s = String(v).trim();
      // números tipo "1234.5", "1,234.5" o "$ 12.000" se dejan como texto si son ambiguos
      const limpio = s.replace(/[$\s]/g, "");
      out[key] = /^-?\d+(\.\d+)?$/.test(limpio) ? Number(limpio) : /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(limpio) ? Number(limpio.replace(/,/g, "")) : s;
    }
  }
  return out;
}

// ─── Utilidades de análisis ───────────────────────────────────

export function esNumerica(filas: Fila[], col: string) {
  const vals = filas.map((f) => f[col]).filter((v) => v !== null);
  return vals.length > 0 && vals.filter((v) => typeof v === "number").length / vals.length > 0.9;
}

export function esFecha(filas: Fila[], col: string) {
  const vals = filas.slice(0, 200).map((f) => f[col]).filter((v) => v !== null);
  if (!vals.length) return false;
  return vals.filter((v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}|^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(v) && !isNaN(parseFecha(v))).length / vals.length > 0.8;
}

export function parseFecha(v: Valor): number {
  if (typeof v !== "string") return NaN;
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); // dd/mm/yyyy
  if (m) return Date.UTC(Number(m[3].length === 2 ? "20" + m[3] : m[3]), Number(m[2]) - 1, Number(m[1]));
  return Date.parse(v);
}

export function cardinalidad(filas: Fila[], col: string) {
  return new Set(filas.map((f) => f[col])).size;
}

/** Resumen compacto del dataset para el system prompt del chat. */
export function resumenParaIA(maxFilas = 200): string {
  const { nombre, filas, columnas } = getDataset();
  const lineas: string[] = [`Archivo: ${nombre}`, `Filas: ${filas.length}`, `Columnas: ${columnas.join(", ")}`, "", "ESTADÍSTICAS POR COLUMNA:"];
  for (const c of columnas) {
    const vals = filas.map((f) => f[c]).filter((v) => v !== null);
    const nulos = filas.length - vals.length;
    if (esNumerica(filas, c)) {
      const nums = vals.filter((v): v is number => typeof v === "number").sort((a, b) => a - b);
      const suma = nums.reduce((a, b) => a + b, 0);
      lineas.push(`- ${c} (numérica): min=${nums[0]}, max=${nums[nums.length - 1]}, promedio=${(suma / nums.length).toFixed(2)}, mediana=${nums[Math.floor(nums.length / 2)]}, suma=${suma.toFixed(2)}, nulos=${nulos}`);
    } else {
      const conteo = new Map<string, number>();
      for (const v of vals) conteo.set(String(v), (conteo.get(String(v)) ?? 0) + 1);
      const top = [...conteo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
      const tipo = esFecha(filas, c) ? "fecha" : "texto";
      const extra = tipo === "fecha" ? ` rango=${[...conteo.keys()].sort()[0]} → ${[...conteo.keys()].sort().at(-1)}` : "";
      lineas.push(`- ${c} (${tipo}): ${conteo.size} valores distintos, nulos=${nulos}${extra}. Top: ${top.map(([k, n]) => `${k} (${n})`).join("; ")}`);
    }
  }
  // Agregados por cada columna categórica × cada numérica (precalculados para que las cifras sean exactas)
  const cats = columnas.filter((c) => !esNumerica(filas, c) && cardinalidad(filas, c) <= 30);
  const nums = columnas.filter((c) => esNumerica(filas, c));
  if (cats.length && nums.length) {
    lineas.push("", "AGREGADOS (conteo y suma/promedio por categoría):");
    for (const c of cats.slice(0, 6)) {
      const g = new Map<string, Fila[]>();
      for (const f of filas) {
        const k = String(f[c] ?? "(vacío)");
        if (!g.has(k)) g.set(k, []);
        g.get(k)!.push(f);
      }
      lineas.push(`Por ${c}:`);
      for (const [k, fs_] of [...g.entries()].sort((a, b) => b[1].length - a[1].length)) {
        const partes = nums.slice(0, 5).map((n) => {
          const v = fs_.map((f) => f[n]).filter((x): x is number => typeof x === "number");
          const s = v.reduce((a, b) => a + b, 0);
          return `${n}: suma=${s.toFixed(1)} prom=${v.length ? (s / v.length).toFixed(1) : "-"}`;
        });
        lineas.push(`  ${k}: n=${fs_.length} | ${partes.join(" | ")}`);
      }
    }
  }
  const muestra = filas.length <= maxFilas ? filas : filas.filter((_, i) => i % Math.ceil(filas.length / maxFilas) === 0).slice(0, maxFilas);
  lineas.push("", `FILAS (${muestra.length === filas.length ? "todas" : `muestra de ${muestra.length} de ${filas.length}`}, CSV):`);
  lineas.push(Papa.unparse(muestra, { columns: columnas }));
  return lineas.join("\n");
}

// ─── Datos de ejemplo (mientras llega el dataset real) ────────

function mockDataset(): Dataset {
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const estados = ["entregado", "entregado", "entregado", "entregado", "cancelado", "en camino"];
  const filas: Fila[] = [];
  const inicio = Date.UTC(2026, 10, 1);
  for (let i = 0; i < 240; i++) {
    const t = TIENDAS[Math.floor(rnd() * TIENDAS.length)];
    const fecha = new Date(inicio + Math.floor(rnd() * 30) * 86400000).toISOString().slice(0, 10);
    filas.push({
      pedido_id: `o${i + 1}`,
      fecha,
      tienda: t.nombre,
      tipo: t.tipo,
      categoria: t.categoria,
      ciudad: t.ciudad,
      total: Math.round((15000 + rnd() * 60000) / 100) * 100,
      minutos_entrega: Math.round(t.tiempoMin * (0.7 + rnd() * 0.9)),
      estado: estados[Math.floor(rnd() * estados.length)],
      calificacion: Math.round((3 + rnd() * 2) * 10) / 10,
    });
  }
  return { nombre: "ejemplo (mock.ts)", filas, columnas: Object.keys(filas[0]), demo: true };
}
