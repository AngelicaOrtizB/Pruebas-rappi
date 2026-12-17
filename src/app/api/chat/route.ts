import { askAI, type Mensaje } from "@/lib/ai";
import { contextoPregunta, getHourlyByDay, getSummary } from "@/lib/availability";

// POST /api/chat  { messages: [{ role: "user" | "assistant", content: string }] }

const CASO = `Eres el analista de datos de Rappi para la disponibilidad de tiendas. Respondes preguntas sobre el dataset del dashboard.

CONTEXTO DEL CASO:
- Métrica: "synthetic_monitoring_visible_stores" = número de tiendas visibles (online) en la app de Rappi en cada instante, medido por monitoreo sintético cada 10 segundos. Más tiendas visibles = más oferta para el usuario.
- Periodo: 1 al 11 de febrero de 2026. Todas las fechas/horas están en hora de Bogotá (UTC-05:00).
- Patrón normal: la disponibilidad sube desde ~06:00, llega al pico entre 14:00 y 18:00 (~5,2 millones), y cae casi a 0 hacia las 00:06 por el cierre nocturno; entre ~00:06 y 06:11 no hay datos (cierre normal, NO es una caída).
- "Caída anómala": caída de ≥5 % y ≥100.000 tiendas de un minuto al siguiente, fuera de 23:00–06:30. El evento más grave es el mar 10 feb 15:24–15:32 (5,38 M → 1,69 M, -69 %).
- Fin de semana = dom 1, sáb 7 y dom 8 de febrero; el resto son días hábiles. No hay festivos en el periodo. El 11 feb solo tiene datos hasta las 15:00 (día parcial, su promedio no es comparable).`;

const REGLAS = `REGLAS:
- Responde SOLO con base en los DATOS de abajo. Si algo no está en los datos, dilo ("no está en los datos") y no inventes.
- Da cifras concretas con fecha y hora (formato es-CO: 3.208.767 o 3,2 M). Prefiere los agregados precalculados (son exactos). Copia cada cifra EXACTAMENTE, dígito por dígito, como aparece en los datos (con puntos de miles); nunca la redondees ni la reescribas de memoria.
- Español, breve y directo: primero la respuesta en 1–2 frases, luego 2–4 viñetas de detalle con "•". La interfaz muestra texto plano: NO uses tablas markdown, ni **negritas**, ni encabezados #.
- Si la pregunta es sobre un momento puntual y tienes el DETALLE de esa ventana, úsalo y describe qué pasó antes/durante/después.`;

// Los números grandes van ya formateados ("6.198.472") para que la IA los copie tal cual:
// con números crudos (6198472) el modelo a veces se equivocaba al ponerles los puntos.
const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const json = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "number" && Number.isInteger(x) && Math.abs(x) >= 1000 ? miles(x) : x));

export async function POST(req: Request) {
  try {
    const { messages } = (await req.json()) as { messages?: Mensaje[] };
    if (!Array.isArray(messages) || !messages.length) {
      return Response.json({ error: "Falta 'messages'" }, { status: 400 });
    }
    const limpio = messages
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-20);
    while (limpio.length && limpio[0].role !== "user") limpio.shift();
    if (!limpio.length) return Response.json({ error: "Falta una pregunta" }, { status: 400 });

    const detalle = contextoPregunta(limpio.at(-1)!.content);
    const sum = getSummary();
    const ranking = [...sum.promedio_por_hora].sort((a, b) => b.promedio - a.promedio).map((h) => `${h.hora}h=${miles(h.promedio)}`).join(", ");
    const grupo = (finde: boolean) => {
      const d = sum.promedio_por_dia.filter((x) => (x.dia === "sábado" || x.dia === "domingo") === finde && x.fecha !== "2026-02-11");
      const p = (x: (typeof d)[number]) => (x as unknown as { puntos: number }).puntos;
      return Math.round(d.reduce((a, x) => a + x.promedio * p(x), 0) / d.reduce((a, x) => a + p(x), 0));
    };
    const dias = [...sum.promedio_por_dia].filter((x) => x.fecha !== "2026-02-11").sort((a, b) => a.promedio - b.promedio).map((x) => `${x.dia} ${x.fecha}=${miles(x.promedio)}`).join(", ");
    const calculos = `CÁLCULOS EXACTOS (úsalos tal cual):\n- Días completos ordenados de MENOR a MAYOR promedio (el 11 feb se excluye por ser parcial; menciónalo aparte si aplica): ${dias}\n- Horas del día ordenadas de mayor a menor promedio: ${ranking}\n- Promedio días hábiles (lun–vie, sin el 11 feb parcial): ${miles(grupo(false))}; promedio fin de semana (dom 1, sáb 7, dom 8): ${miles(grupo(true))}`;
    const system = [
      CASO,
      REGLAS,
      calculos,
      `RESUMEN (summary.json):\n${json(getSummary())}`,
      `PROMEDIO POR DÍA Y HORA (hora = "YYYY-MM-DD HH"; tiendas visibles):\n${json(getHourlyByDay())}`,
      detalle ? `DETALLE PARA ESTA PREGUNTA:\n${detalle}` : "",
    ].filter(Boolean).join("\n\n");

    const result = await askAI({ system, messages: limpio });
    return Response.json(result);
  } catch (err) {
    console.error(err);
    return Response.json({ error: "La IA (Gemini) está saturada en este momento. Intenta de nuevo en unos segundos." }, { status: 500 });
  }
}
