"use client";

import { useEffect, useRef, useState } from "react";

// Chat reutilizable: se usa en la página /chat y en el panel lateral del dashboard.
const EJEMPLOS = [
  "¿A qué hora hay más tiendas disponibles?",
  "¿Qué pasó el 9 de febrero a las 20:45?",
  "¿Qué día tuvo menor disponibilidad?",
  "Compara el fin de semana vs días hábiles",
  "¿Qué pasó el 10 de febrero a las 15:30?",
];

type Msg = { role: "user" | "assistant"; content: string; demo?: boolean; error?: boolean };

export default function Chat({ compacto = false }: { compacto?: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [cargando, setCargando] = useState(false);
  const lista = useRef<HTMLDivElement>(null);

  // Baja el scroll de la conversación (solo dentro de la caja del chat, no de la página)
  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [msgs, cargando]);

  async function enviar(texto: string) {
    if (!texto.trim() || cargando) return;
    const nuevos: Msg[] = [...msgs, { role: "user", content: texto.trim() }];
    setMsgs(nuevos);
    setInput("");
    setCargando(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nuevos.filter((m) => !m.error).map(({ role, content }) => ({ role, content })) }),
      });
      const d = await r.json();
      setMsgs([...nuevos, d.error ? { role: "assistant", content: d.error, error: true } : { role: "assistant", content: d.text, demo: d.demo }]);
    } catch {
      setMsgs([...nuevos, { role: "assistant", content: "No se pudo conectar con el servidor.", error: true }]);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {msgs.length > 0 && (
        <div className="mb-2 flex justify-end">
          <button onClick={() => setMsgs([])} className="text-sm text-[#E63E36] hover:underline">Nueva conversación</button>
        </div>
      )}

      <div ref={lista} className={`flex-1 space-y-3 overflow-y-auto rounded-2xl bg-white p-4 ${compacto ? "" : "shadow-sm"}`} style={compacto ? undefined : { minHeight: "55vh" }}>
        {msgs.length === 0 && (
          <div className={`${compacto ? "py-4" : "py-8"} text-center text-gray-500`}>
            <p className="mb-4 text-sm">Tiendas visibles en Rappi · 1–11 feb 2026 · hora Bogotá. Prueba con:</p>
            <div className="flex flex-wrap justify-center gap-2">
              {EJEMPLOS.map((e) => (
                <button key={e} onClick={() => enviar(e)} className="rounded-full border border-[#FFC9C6] bg-[#FFF3F2] px-3 py-1.5 text-sm text-[#C9302A] hover:bg-[#FFE3E1]">
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user" ? "bg-[#FF4940] text-white" : m.error ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-900"
              }`}
            >
              {m.content}
              {m.demo && <div className="mt-1 text-xs text-amber-700">Modo demo (sin GEMINI_API_KEY)</div>}
            </div>
          </div>
        ))}
        {cargando && (
          <div className="flex justify-start">
            <div className="animate-pulse rounded-2xl bg-gray-100 px-4 py-2.5 text-sm text-gray-500">Analizando los datos… (puede tardar unos segundos)</div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar(input);
        }}
        className="mt-3 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu pregunta…"
          className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-4 py-3 outline-none focus:border-[#FF4940]"
        />
        <button disabled={cargando || !input.trim()} className="rounded-xl bg-[#FF4940] px-5 py-3 font-semibold text-white hover:bg-[#E63E36] disabled:opacity-50">
          Enviar
        </button>
      </form>
    </div>
  );
}
