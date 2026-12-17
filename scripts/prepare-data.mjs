// Prepara los datos de disponibilidad (sin dependencias).
// Uso: node scripts/prepare-data.mjs [ruta/Archivo.zip | carpeta-con-csv]
// Genera data/availability_1min.csv y data/summary.json
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = process.argv[2] || path.join(ROOT, "data/raw/Archivo.zip");
const OUT = path.join(ROOT, "data");

// ── 1. Leer CSV (desde zip o carpeta) ──────────────────────────
function readZip(file) {
  const buf = fs.readFileSync(file);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = [];
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    p += 46 + nlen + elen + clen;
    if (name.startsWith("__MACOSX") || !name.toLowerCase().endsWith(".csv")) continue;
    const ds = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const raw = buf.subarray(ds, ds + csize);
    files.push({ name, text: (method === 8 ? zlib.inflateRawSync(raw) : raw).toString("utf8") });
  }
  return files;
}
function readDir(dir) {
  return fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".csv"))
    .map((name) => ({ name, text: fs.readFileSync(path.join(dir, name), "utf8") }));
}
function parseCSV(text) {
  const rows = []; let row = [], cur = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const MES = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
// "Sun Feb 01 2026 06:11:20 GMT-0500 (...)" → "2026-02-01T06:11:20" (hora local Bogotá, -05:00)
function parseHeader(h) {
  const m = h.slice(0, 33).match(/^\w{3} (\w{3}) (\d{2}) (\d{4}) (\d{2}:\d{2}:\d{2}) GMT([+-]\d{4})/);
  if (!m) return null;
  if (m[5] !== "-0500") throw new Error("Zona horaria inesperada: " + h);
  return `${m[3]}-${MES[m[1]]}-${m[2]}T${m[4]}`;
}

const files = fs.statSync(SRC).isDirectory() ? readDir(SRC) : readZip(SRC);
const pts = new Map();
for (const f of files) {
  const rows = parseCSV(f.text);
  const head = rows[0];
  for (const r of rows.slice(1)) {
    if (r[1] !== "synthetic_monitoring_visible_stores") continue;
    for (let j = 4; j < head.length; j++) {
      const v = r[j];
      if (v === undefined || v === "") continue;
      const t = parseHeader(head[j]);
      if (t) pts.set(t, Number(v));
    }
  }
}
const series = [...pts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
console.log(`Archivos: ${files.length} · puntos 10 s: ${series.length}`);

// ── 2. Agregado por minuto ──────────────────────────────────────
const minutes = new Map();
for (const [t, v] of series) {
  const k = t.slice(0, 16);
  const m = minutes.get(k) ?? { sum: 0, n: 0, min: Infinity, max: -Infinity };
  m.sum += v; m.n++; m.min = Math.min(m.min, v); m.max = Math.max(m.max, v);
  minutes.set(k, m);
}
const rows1 = [...minutes.entries()].map(([k, m]) => ({ t: k, avg: Math.round(m.sum / m.n), min: m.min, max: m.max, samples: m.n }));
fs.writeFileSync(path.join(OUT, "availability_1min.csv"),
  "timestamp,avg,min,max,samples\n" + rows1.map((r) => `${r.t}:00-05:00,${r.avg},${r.min},${r.max},${r.samples}`).join("\n") + "\n");

// ── 3. Resumen ──────────────────────────────────────────────────
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const toMs = (t) => Date.parse(t.length === 16 ? t + ":00-05:00" : t + "-05:00");
const dow = (d) => DIAS[new Date(d + "T12:00:00-05:00").getUTCDay()];
const closed = (hhmm) => hhmm >= "23:00" || hhmm < "06:30"; // cierre normal nocturno
const r0 = (x) => Math.round(x);

let sum = 0, mx = series[0], mn = series[0];
for (const s of series) { sum += s[1]; if (s[1] > mx[1]) mx = s; if (s[1] < mn[1]) mn = s; }
let opMin = null;
for (const s of series) if (!closed(s[0].slice(11, 16)) && (!opMin || s[1] < opMin[1])) opMin = s;

const byDay = new Map(), byHour = new Map(), byDayHour = new Map();
for (const [t, v] of series) {
  const d = t.slice(0, 10), h = Number(t.slice(11, 13));
  for (const [map, k] of [[byDay, d], [byHour, h], [byDayHour, `${d} ${String(h).padStart(2, "0")}`]]) {
    const a = map.get(k) ?? { s: 0, n: 0, max: -Infinity, min: Infinity };
    a.s += v; a.n++; a.max = Math.max(a.max, v); a.min = Math.min(a.min, v); map.set(k, a);
  }
}

const drops = [];
for (let i = 1; i < rows1.length; i++) {
  const a = rows1[i - 1], b = rows1[i];
  if (toMs(b.t) - toMs(a.t) !== 60000) continue;
  if (closed(a.t.slice(11, 16)) || closed(b.t.slice(11, 16))) continue;
  const delta = b.avg - a.avg;
  if (delta < 0) drops.push({ timestamp: b.t, antes: a.avg, despues: b.avg, cambio: delta, cambio_pct: +(100 * delta / a.avg).toFixed(2) });
}
// Caídas anómalas: minutos con caída ≤ -5 % (fuera de 23:00–06:30), agrupados si están a ≤ 3 min
const anomalies = [];
for (const d of [...drops].sort((x, y) => (x.timestamp < y.timestamp ? -1 : 1))) {
  if (d.cambio_pct > -5 || d.cambio > -100000) continue;
  const last = anomalies.at(-1);
  if (last && toMs(d.timestamp) - toMs(last.fin) <= 180000) {
    last.fin = d.timestamp; last.despues = d.despues;
    if (d.cambio_pct < last.peor_pct) { last.peor_pct = d.cambio_pct; last.peor_minuto = d.timestamp; }
  } else anomalies.push({ inicio: d.timestamp, fin: d.timestamp, antes: d.antes, despues: d.despues, peor_minuto: d.timestamp, peor_pct: d.cambio_pct });
}
for (const e of anomalies) { e.cambio = e.despues - e.antes; e.cambio_pct = +(100 * e.cambio / e.antes).toFixed(2); }
drops.sort((x, y) => x.cambio - y.cambio);

const gaps = [];
for (let i = 1; i < series.length; i++) {
  const g = (toMs(series[i][0]) - toMs(series[i - 1][0])) / 1000;
  if (g > 60) gaps.push({ desde: series[i - 1][0], hasta: series[i][0], segundos: g });
}

const first = series[0][0], last = series.at(-1)[0];
const totalMin = (toMs(last.slice(0, 16)) - toMs(first.slice(0, 16))) / 60000 + 1;
const summary = {
  metrica: "synthetic_monitoring_visible_stores (número de tiendas visibles en la app, muestreo cada 10 s)",
  zona_horaria: "America/Bogota (UTC-05:00)",
  rango: { desde: first, hasta: last },
  puntos_10s: series.length,
  minutos_con_datos: rows1.length,
  minutos_en_rango: totalMin,
  cobertura_pct: +(100 * rows1.length / totalMin).toFixed(2),
  promedio: r0(sum / series.length),
  maximo: { valor: mx[1], timestamp: mx[0] },
  minimo: { valor: mn[1], timestamp: mn[0] },
  minimo_horario_operativo: { valor: opMin[1], timestamp: opMin[0], nota: "excluye 23:00–06:30 (cierre nocturno normal)" },
  promedio_por_dia: [...byDay.entries()].map(([d, a]) => ({ fecha: d, dia: dow(d), promedio: r0(a.s / a.n), max: a.max, min: a.min, puntos: a.n })),
  promedio_por_hora: [...byHour.entries()].sort((a, b) => a[0] - b[0]).map(([h, a]) => ({ hora: h, promedio: r0(a.s / a.n), max: a.max, min: a.min })),
  top_caidas_minuto: drops.slice(0, 10),
  criterio_caida_anomala: "minuto con caída ≥ 5 % y ≥ 100.000 tiendas vs el minuto anterior, fuera de 23:00–06:30 (cierre normal); minutos a ≤ 3 min se agrupan en un evento",
  caidas_anomalas: anomalies,
  huecos_mayores_1min: gaps,
};
fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(OUT, "hourly_by_day.json"), JSON.stringify(
  [...byDayHour.entries()].map(([k, a]) => ({ hora: k, promedio: r0(a.s / a.n), min: a.min, max: a.max }))));
console.log(`Minutos: ${rows1.length} · rango ${first} → ${last} · máx ${mx[1]} (${mx[0]}) · promedio ${summary.promedio} · huecos ${gaps.length}`);
