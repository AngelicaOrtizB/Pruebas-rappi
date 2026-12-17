"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const NARANJA = "#FF4940";
const fmt = (n: number) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1, notation: Math.abs(n) >= 1e6 ? "compact" : "standard" }).format(n);

type Punto = { nombre: string; valor: number };

function Card({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-3 font-semibold text-gray-800">{titulo}</h2>
      <div className="h-72">{children}</div>
    </div>
  );
}

export function Barras({ titulo, data, horizontal }: { titulo: string; data: Punto[]; horizontal?: boolean }) {
  return (
    <Card titulo={titulo}>
      <ResponsiveContainer width="100%" height="100%">
        {horizontal ? (
          <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tickFormatter={fmt} fontSize={12} />
            <YAxis type="category" dataKey="nombre" width={120} fontSize={12} />
            <Tooltip formatter={(v) => fmt(Number(v))} />
            <Bar dataKey="valor" fill={NARANJA} radius={[0, 6, 6, 0]} />
          </BarChart>
        ) : (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="nombre" fontSize={12} interval={0} angle={data.length > 6 ? -30 : 0} textAnchor={data.length > 6 ? "end" : "middle"} height={data.length > 6 ? 70 : 30} />
            <YAxis tickFormatter={fmt} fontSize={12} />
            <Tooltip formatter={(v) => fmt(Number(v))} />
            <Bar dataKey="valor" fill={NARANJA} radius={[6, 6, 0, 0]} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </Card>
  );
}

export function Linea({ titulo, data }: { titulo: string; data: Punto[] }) {
  return (
    <Card titulo={titulo}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="nombre" fontSize={12} />
          <YAxis tickFormatter={fmt} fontSize={12} />
          <Tooltip formatter={(v) => fmt(Number(v))} />
          <Line type="monotone" dataKey="valor" stroke={NARANJA} strokeWidth={2.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}
