import fs from "node:fs";
import path from "node:path";

// Capa de datos de disponibilidad (solo servidor). Los archivos los genera scripts/prepare-data.mjs.
const DIR = path.join(process.cwd(), "data");

export type Serie = { t: string[]; avg: number[]; min: number[]; max: number[]; samples: number[] };
export type Anomalia = { inicio: string; fin: string; antes: number; despues: number; peor_minuto: string; peor_pct: number; cambio: number; cambio_pct: number };
export type Summary = {
  rango: { desde: string; hasta: string };
  puntos_10s: number;
  promedio: number;
  maximo: { valor: number; timestamp: string };
  minimo_horario_operativo: { valor: number; timestamp: string };
  promedio_por_dia: { fecha: string; dia: string; promedio: number; max: number; min: number }[];
  promedio_por_hora: { hora: number; promedio: number; max: number; min: number }[];
  caidas_anomalas: Anomalia[];
  [k: string]: unknown;
};

let serie: Serie | null = null;
let summary: Summary | null = null;
let hourlyByDay: { hora: string; promedio: number; min: number; max: number }[] | null = null;

export function getSerie(): Serie {
  if (serie) return serie;
  const lines = fs.readFileSync(path.join(DIR, "availability_1min.csv"), "utf8").trim().split("\n").slice(1);
  const s: Serie = { t: [], avg: [], min: [], max: [], samples: [] };
  for (const l of lines) {
    const [t, a, mi, ma, n] = l.split(",");
    s.t.push(t.slice(0, 16));
    s.avg.push(+a); s.min.push(+mi); s.max.push(+ma); s.samples.push(+n);
  }
  return (serie = s);
}

export function getSummary(): Summary {
  return (summary ??= JSON.parse(fs.readFileSync(path.join(DIR, "summary.json"), "utf8")));
}

export function getHourlyByDay() {
  return (hourlyByDay ??= JSON.parse(fs.readFileSync(path.join(DIR, "hourly_by_day.json"), "utf8")));
}

const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// ── Contexto extra para el chat según fechas/horas mencionadas ─────────────
const MESES: Record<string, number> = { ene: 1, enero: 1, feb: 2, febrero: 2, mar: 3, marzo: 3 };

function fechasEnTexto(q: string): string[] {
  const s = q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const out = new Set<string>();
  for (const m of s.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)) out.add(`${m[1]}-${m[2]}-${m[3]}`);
  for (const m of s.matchAll(/\b(\d{1,2})\s*(?:de\s+)?(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?)\b/g))
    out.add(`2026-${String(MESES[m[2]] ?? MESES[m[2].slice(0, 3)]).padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  for (const m of s.matchAll(/\b(\d{1,2})\/(\d{1,2})\b/g)) out.add(`2026-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  return [...out];
}

function horaEnTexto(q: string): number | null {
  const s = q.toLowerCase();
  const m = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|am|pm|h\b|hrs?\b)?/g);
  for (const raw of m ?? []) {
    const r = raw.match(/(\d{1,2})(?::(\d{2}))?\s*(.*)/)!;
    if (!r[2] && !r[3]) continue; // número suelto (p. ej. un día) → no es hora
    let h = +r[1];
    const mi = r[2] ? +r[2] : 0;
    if (/p/.test(r[3]) && h < 12) h += 12;
    if (/a/.test(r[3]) && h === 12) h = 0;
    if (h < 24 && mi < 60) return h * 60 + mi;
  }
  return null;
}

export function contextoPregunta(q: string): string {
  const s = getSerie();
  const fechas = fechasEnTexto(q).filter((f) => s.t.some((t) => t.startsWith(f))).slice(0, 2);
  if (!fechas.length) return "";
  const hora = horaEnTexto(q);
  const partes: string[] = [];
  for (const f of fechas) {
    if (hora !== null) {
      const ventana = fechas.length > 1 ? 60 : 90; // minutos antes/después
      const filas: string[] = [];
      for (let i = 0; i < s.t.length; i++) {
        if (!s.t[i].startsWith(f)) continue;
        const m = +s.t[i].slice(11, 13) * 60 + +s.t[i].slice(14, 16);
        if (Math.abs(m - hora) <= ventana) filas.push(`${s.t[i].slice(11)} | ${miles(s.avg[i])} | ${miles(s.min[i])} | ${miles(s.max[i])}`);
      }
      partes.push(`Detalle por minuto del ${f} (±${ventana} min alrededor de ${String(Math.floor(hora / 60)).padStart(2, "0")}:${String(hora % 60).padStart(2, "0")}). Columnas: hora | promedio | min | max\n${filas.slice(0, 300).join("\n") || "(sin datos en esa ventana)"}`);
    } else {
      // Día completo en bloques de 15 min
      const b = new Map<string, { s: number; n: number; mi: number; ma: number }>();
      for (let i = 0; i < s.t.length; i++) {
        if (!s.t[i].startsWith(f)) continue;
        const k = s.t[i].slice(11, 14) + String(Math.floor(+s.t[i].slice(14, 16) / 15) * 15).padStart(2, "0");
        const a = b.get(k) ?? { s: 0, n: 0, mi: Infinity, ma: -Infinity };
        a.s += s.avg[i] * s.samples[i]; a.n += s.samples[i]; a.mi = Math.min(a.mi, s.min[i]); a.ma = Math.max(a.ma, s.max[i]);
        b.set(k, a);
      }
      partes.push(`Detalle del ${f} en bloques de 15 min. Columnas: inicio | promedio | min | max\n${[...b].map(([k, a]) => `${k} | ${miles(Math.round(a.s / a.n))} | ${miles(a.mi)} | ${miles(a.ma)}`).join("\n")}`);
    }
  }
  return partes.join("\n\n");
}
