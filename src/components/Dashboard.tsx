"use client";

import { useMemo, useState } from "react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Anomalia, Serie } from "@/lib/availability";

const NARANJA = "#f97316";
const GRIS = "#94a3b8";
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const nf = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const fmt = (n: number) => nf.format(Math.round(n));
const fmtM = (n: number) => (Math.abs(n) >= 1e6 ? `${(n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 2 })} M` : Math.abs(n) >= 1e3 ? `${Math.round(n / 1e3).toLocaleString("es-CO")} mil` : fmt(n));
const dow = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
const etiquetaDia = (d: string) => `${DIAS[dow(d)]} ${+d.slice(8, 10)} feb`;
const fechaHora = (t: string) => `${etiquetaDia(t.slice(0, 10))} ${t.slice(11, 16)}`;
const cerrado = (hhmm: string) => hhmm >= "23:00" || hhmm < "06:30";
const toMs = (t: string) => Date.parse(t + ":00-05:00");

type Props = { serie: Serie; anomalias: Anomalia[]; puntos10s: number };

export default function Dashboard({ serie, anomalias, puntos10s }: Props) {
  const dias = useMemo(() => [...new Set(serie.t.map((t) => t.slice(0, 10)))], [serie]);
  const [desde, setDesde] = useState(dias[0]);
  const [hasta, setHasta] = useState(dias.at(-1)!);
  const [hIni, setHIni] = useState(0);
  const [hFin, setHFin] = useState(23);
  const [tipoDia, setTipoDia] = useState<"todos" | "habiles" | "finde">("todos");

  const diaOk = (d: string) => {
    if (d < desde || d > hasta) return false;
    const w = dow(d);
    if (tipoDia === "habiles") return w >= 1 && w <= 5;
    if (tipoDia === "finde") return w === 0 || w === 6;
    return true;
  };
  const horaOk = (h: number) => h >= hIni && h <= hFin;

  const r = useMemo(() => {
    const idx: number[] = [];
    for (let i = 0; i < serie.t.length; i++) {
      const t = serie.t[i];
      if (diaOk(t.slice(0, 10)) && horaOk(+t.slice(11, 13))) idx.push(i);
    }
    // KPIs
    let s = 0, n = 0, pico = -1, picoT = "", minOp = Infinity, minOpT = "";
    for (const i of idx) {
      s += serie.avg[i] * serie.samples[i]; n += serie.samples[i];
      if (serie.max[i] > pico) { pico = serie.max[i]; picoT = serie.t[i]; }
      if (+serie.t[i].slice(11, 13) >= 12 && +serie.t[i].slice(11, 13) <= 21 && serie.min[i] < minOp) { minOp = serie.min[i]; minOpT = serie.t[i]; }
    }
    // Cobertura: minutos con datos / minutos esperados en la ventana filtrada (dentro del rango medido)
    let esperados = 0;
    const ini = toMs(serie.t[0]), fin = toMs(serie.t.at(-1)!);
    for (let m = ini; m <= fin; m += 60000) {
      const t = new Date(m - 5 * 3600000).toISOString();
      if (diaOk(t.slice(0, 10)) && horaOk(+t.slice(11, 13))) esperados++;
    }
    const anom = anomalias
      .filter((a) => diaOk(a.peor_minuto.slice(0, 10)) && horaOk(+a.peor_minuto.slice(11, 13)))
      .sort((a, b) => a.cambio_pct - b.cambio_pct);

    // Serie temporal con resolución adaptativa
    const nd = new Set(idx.map((i) => serie.t[i].slice(0, 10))).size;
    const paso = nd <= 1 ? 1 : nd <= 3 ? 5 : 15;
    const buckets = new Map<string, { s: number; n: number; mi: number; ma: number }>();
    for (const i of idx) {
      const t = serie.t[i];
      const mm = Math.floor(+t.slice(14, 16) / paso) * paso;
      const k = t.slice(0, 14) + String(mm).padStart(2, "0");
      const b = buckets.get(k) ?? { s: 0, n: 0, mi: Infinity, ma: -Infinity };
      b.s += serie.avg[i] * serie.samples[i]; b.n += serie.samples[i]; b.mi = Math.min(b.mi, serie.min[i]); b.ma = Math.max(b.ma, serie.max[i]);
      buckets.set(k, b);
    }
    const linea = [...buckets].map(([k, b]) => ({ t: k, avg: Math.round(b.s / b.n), rango: [b.mi, b.ma] as [number, number] }));

    // Por día y por hora
    const pd = new Map<string, { s: number; n: number }>(), ph = new Map<number, { s: number; n: number }>();
    const heat = new Map<string, { s: number; n: number }>();
    for (const i of idx) {
      const d = serie.t[i].slice(0, 10), h = +serie.t[i].slice(11, 13), w = serie.avg[i] * serie.samples[i];
      for (const [map, k] of [[pd, d], [ph, h], [heat, `${d} ${h}`]] as const) {
        const a = (map as Map<typeof k, { s: number; n: number }>).get(k) ?? { s: 0, n: 0 };
        a.s += w; a.n += serie.samples[i];
        (map as Map<typeof k, { s: number; n: number }>).set(k, a);
      }
    }
    const porDia = [...pd].map(([d, a]) => ({ dia: etiquetaDia(d), fecha: d, valor: Math.round(a.s / a.n), finde: [0, 6].includes(dow(d)), parcial: d === dias.at(-1) }));
    const porHora = [...ph].sort((a, b) => a[0] - b[0]).map(([h, a]) => ({ hora: `${String(h).padStart(2, "0")}h`, valor: Math.round(a.s / a.n) }));
    const heatMax = Math.max(1, ...[...heat.values()].map((a) => a.s / a.n));

    return {
      kpi: { prom: n ? s / n : 0, pico, picoT, minOp, minOpT, anom: anom.length, cobertura: esperados ? (100 * idx.length) / esperados : 0, minutos: idx.length },
      linea, paso, porDia, porHora, anom, heat, heatMax,
      diasVis: dias.filter(diaOk),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serie, anomalias, desde, hasta, hIni, hFin, tipoDia]);

  const horas = Array.from({ length: 24 }, (_, h) => h);
  const sel = "rounded-lg border border-orange-200 bg-white px-2 py-1.5 text-sm";
  const chip = (on: boolean) => `rounded-full px-3 py-1 text-sm ${on ? "bg-orange-500 text-white" : "bg-orange-100 text-orange-800 hover:bg-orange-200"}`;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-bold">Disponibilidad de tiendas</h1>
          <p className="text-sm text-gray-500">Tiendas visibles en la app (monitoreo sintético cada 10 s) · 1–11 feb 2026 · hora Bogotá (UTC-5)</p>
        </div>
        <p className="text-sm text-gray-500">{fmt(puntos10s)} mediciones · {fmt(serie.t.length)} minutos</p>
      </div>

      {/* FILTROS */}
      <section className="sticky top-[52px] z-[5] mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-white/95 p-4 shadow-sm backdrop-blur">
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Desde
          <select className={sel} value={desde} onChange={(e) => { setDesde(e.target.value); if (e.target.value > hasta) setHasta(e.target.value); }}>
            {dias.map((d) => <option key={d} value={d}>{etiquetaDia(d)}</option>)}
          </select>
          hasta
          <select className={sel} value={hasta} onChange={(e) => { setHasta(e.target.value); if (e.target.value < desde) setDesde(e.target.value); }}>
            {dias.map((d) => <option key={d} value={d}>{etiquetaDia(d)}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Franja
          <select className={sel} value={hIni} onChange={(e) => { const v = +e.target.value; setHIni(v); if (v > hFin) setHFin(v); }}>
            {horas.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
          </select>
          a
          <select className={sel} value={hFin} onChange={(e) => { const v = +e.target.value; setHFin(v); if (v < hIni) setHIni(v); }}>
            {horas.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:59</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={chip(tipoDia === "todos")} onClick={() => setTipoDia("todos")}>Todos</button>
          <button className={chip(tipoDia === "habiles")} onClick={() => setTipoDia("habiles")}>Hábiles</button>
          <button className={chip(tipoDia === "finde")} onClick={() => setTipoDia("finde")}>Fin de semana</button>
          <span className="mx-1 w-px bg-gray-200" />
          <button className={chip(hIni === 7 && hFin === 22)} onClick={() => { setHIni(7); setHFin(22); }}>Operativo 7–23 h</button>
          <button className={chip(hIni === 14 && hFin === 17)} onClick={() => { setHIni(14); setHFin(17); }}>Pico 14–18 h</button>
          <button className="text-sm text-orange-700 hover:underline" onClick={() => { setDesde(dias[0]); setHasta(dias.at(-1)!); setHIni(0); setHFin(23); setTipoDia("todos"); }}>Restablecer</button>
        </div>
      </section>

      {r.kpi.minutos === 0 ? (
        <p className="mt-8 rounded-2xl bg-white p-8 text-center text-gray-500 shadow-sm">No hay datos para este filtro.</p>
      ) : (
        <>
          {/* KPIs */}
          <section className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
            <Kpi label="Promedio tiendas visibles" valor={fmtM(r.kpi.prom)} nota={`${fmt(r.kpi.prom)} tiendas`} />
            <Kpi label="Pico máximo" valor={fmtM(r.kpi.pico)} nota={fechaHora(r.kpi.picoT)} />
            <Kpi label="Mínimo en horas de alta demanda" valor={r.kpi.minOp === Infinity ? "—" : fmtM(r.kpi.minOp)} nota={r.kpi.minOpT ? `${fechaHora(r.kpi.minOpT)} · franja 12–22 h` : "La franja filtrada no incluye 12–22 h"} />
            <Kpi label="Caídas anómalas" valor={String(r.kpi.anom)} nota="≥5 % y ≥100 mil en 1 min" alerta={r.kpi.anom > 0} />
            <Kpi label="% del tiempo con datos" valor={`${r.kpi.cobertura.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`} nota={`${fmt(r.kpi.minutos)} min con medición (00:06–06:11 sin datos por cierre)`} />
          </section>

          {/* Serie temporal */}
          <div className="mt-6">
          <Card titulo="Tiendas visibles en el tiempo" sub={`Promedio cada ${r.paso} min · banda = mínimo–máximo · líneas rojas = caídas anómalas`} alto="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={r.linea} margin={{ left: 0, right: 10, top: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="t" fontSize={11} minTickGap={40} tickFormatter={(t: string) => (r.diasVis.length > 1 ? `${+t.slice(8, 10)} feb ${t.slice(11, 13)}h` : t.slice(11, 16))} />
                <YAxis tickFormatter={fmtM} fontSize={11} width={60} />
                <Tooltip labelFormatter={(t) => fechaHora(String(t))} formatter={(v, name) => (Array.isArray(v) ? [`${fmt(v[0])} – ${fmt(v[1])}`, "Mín–Máx"] : [fmt(Number(v)), name === "avg" ? "Promedio" : String(name)])} />
                <Area dataKey="rango" stroke="none" fill={NARANJA} fillOpacity={0.15} isAnimationActive={false} />
                <Line dataKey="avg" stroke={NARANJA} strokeWidth={1.6} dot={false} isAnimationActive={false} />
                {r.anom.map((a) => {
                  const x = r.linea.find((p) => p.t >= a.peor_minuto.slice(0, 14) + String(Math.floor(+a.peor_minuto.slice(14, 16) / r.paso) * r.paso).padStart(2, "0"))?.t;
                  return x ? <ReferenceLine key={a.inicio} x={x} stroke="#dc2626" strokeDasharray="3 3" /> : null;
                })}
              </ComposedChart>
            </ResponsiveContainer>
          </Card>
          </div>

          <section className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card titulo="Promedio por día" sub="Gris = fin de semana · 11 feb es parcial (hasta 15:00)">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={r.porDia}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="dia" fontSize={11} interval={0} angle={-30} textAnchor="end" height={50} />
                  <YAxis tickFormatter={fmtM} fontSize={11} width={60} />
                  <Tooltip formatter={(v) => [fmt(Number(v)), "Promedio"]} />
                  <Bar dataKey="valor" radius={[6, 6, 0, 0]}>
                    {r.porDia.map((d) => <Cell key={d.fecha} fill={d.finde ? GRIS : NARANJA} fillOpacity={d.parcial ? 0.45 : 1} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
            <Card titulo="Curva diaria: promedio por hora del día" sub="Sube desde 6 am, pico 14–18 h, cierre hacia medianoche">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={r.porHora}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="hora" fontSize={11} interval={1} />
                  <YAxis tickFormatter={fmtM} fontSize={11} width={60} />
                  <Tooltip formatter={(v) => [fmt(Number(v)), "Promedio"]} />
                  <Bar dataKey="valor" fill={NARANJA} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </section>

          {/* Heatmap día × hora */}
          <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-gray-800">Mapa de calor: día × hora</h2>
            <p className="mb-3 text-xs text-gray-500">Promedio de tiendas visibles; más oscuro = más tiendas. Vacío = sin datos.</p>
            <div className="overflow-x-auto">
              <table className="text-[10px]">
                <thead>
                  <tr>
                    <th />
                    {horas.filter(horaOk).map((h) => <th key={h} className="px-0.5 font-normal text-gray-500">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {r.diasVis.map((d) => (
                    <tr key={d}>
                      <td className="whitespace-nowrap pr-2 text-xs text-gray-600">{etiquetaDia(d)}</td>
                      {horas.filter(horaOk).map((h) => {
                        const a = r.heat.get(`${d} ${h}`);
                        const v = a ? a.s / a.n : null;
                        return (
                          <td key={h} title={v === null ? "Sin datos" : `${etiquetaDia(d)} ${h}:00 · ${fmt(v)}`} className="h-6 w-7 border border-white" style={{ background: v === null ? "#f3f4f6" : `rgba(249,115,22,${0.08 + 0.92 * (v / r.heatMax)})` }} />
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Tabla de caídas */}
          <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm">
            <h2 className="px-5 pt-4 font-semibold text-gray-800">Caídas anómalas ({r.anom.length})</h2>
            <p className="px-5 text-xs text-gray-500">Minutos con caída ≥5 % y ≥100.000 tiendas vs el minuto anterior, fuera del cierre nocturno (23:00–06:30). Ordenadas por severidad.</p>
            <div className="overflow-x-auto p-5">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-orange-200 text-gray-500">
                    <th className="px-3 py-2 font-medium">Fecha / hora</th>
                    <th className="px-3 py-2 text-right font-medium">Antes</th>
                    <th className="px-3 py-2 text-right font-medium">Después</th>
                    <th className="px-3 py-2 text-right font-medium">Cambio</th>
                    <th className="px-3 py-2 text-right font-medium">% cambio</th>
                    <th className="px-3 py-2 text-right font-medium">Peor minuto</th>
                  </tr>
                </thead>
                <tbody>
                  {r.anom.map((a) => (
                    <tr key={a.inicio} className="border-b border-gray-100 hover:bg-orange-50">
                      <td className="whitespace-nowrap px-3 py-2">{fechaHora(a.inicio)}{a.fin !== a.inicio && `–${a.fin.slice(11, 16)}`}</td>
                      <td className="px-3 py-2 text-right">{fmt(a.antes)}</td>
                      <td className="px-3 py-2 text-right">{fmt(a.despues)}</td>
                      <td className="px-3 py-2 text-right text-red-600">{fmt(a.cambio)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-red-600">{a.cambio_pct.toLocaleString("es-CO")} %</td>
                      <td className="px-3 py-2 text-right text-gray-500">{a.peor_minuto.slice(11, 16)} ({a.peor_pct.toLocaleString("es-CO")} %)</td>
                    </tr>
                  ))}
                  {!r.anom.length && <tr><td colSpan={6} className="px-3 py-4 text-center text-gray-500">Sin caídas anómalas en este filtro.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {/* Hallazgos */}
          <section className="mt-6 rounded-2xl border-l-4 border-orange-500 bg-white p-5 text-sm shadow-sm">
            <h2 className="mb-2 font-semibold text-gray-800">Hallazgos clave</h2>
            <ul className="list-disc space-y-1 pl-5 text-gray-700">
              <li>Ciclo diario claro: sube desde las 6 am, pico entre 14 y 18 h (~5,2 M tiendas) y cae a ~0 hacia las 00:06 por el cierre nocturno.</li>
              <li>Día más alto: viernes 6 feb (promedio 3,72 M; pico absoluto 6,20 M a las 16:01). Más bajos: lunes 2 feb (2,62 M) y domingo 8 feb (2,74 M).</li>
              <li>Incidente más grave: martes 10 feb 15:24–15:32, de 5,38 M a 1,69 M tiendas (-69 %) en pleno horario pico.</li>
              <li>Otras caídas bruscas: dom 8 feb 18:29–18:35 (-43 %), jue 5 feb 21:08–21:11 (-31 %) y lun 9 feb 20:46 (-470 mil en 1 min).</li>
            </ul>
          </section>
        </>
      )}
    </main>
  );
}

function Kpi({ label, valor, nota, alerta }: { label: string; valor: string; nota?: string; alerta?: boolean }) {
  return (
    <div className={`rounded-2xl border-l-4 bg-white p-4 shadow-sm ${alerta ? "border-red-500" : "border-orange-500"}`}>
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${alerta ? "text-red-600" : "text-gray-900"}`}>{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-gray-500">{nota}</p>}
    </div>
  );
}

function Card({ titulo, sub, children, alto = "h-72" }: { titulo: string; sub?: string; children: React.ReactNode; alto?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-gray-800">{titulo}</h2>
      {sub && <p className="mb-3 text-xs text-gray-500">{sub}</p>}
      <div className={alto}>{children}</div>
    </div>
  );
}
