import Anthropic from "@anthropic-ai/sdk";

// ─────────────────────────────────────────────────────────────
// Helper único para hablar con la IA. Úsalo desde cualquier ruta /api.
// Usa GEMINI_API_KEY si existe; si no, ANTHROPIC_API_KEY; sin ninguna, responde en "modo demo" (texto simulado)
// para que la presentación NUNCA se caiga por falta de clave o de internet.
// ─────────────────────────────────────────────────────────────

const MODEL = process.env.AI_MODEL || "claude-opus-5-5";

export type AskOptions = {
  system?: string; // rol / reglas de la IA
  prompt?: string; // lo que escribe la persona usuaria (+ datos de contexto)
  messages?: Mensaje[]; // historial multi-turno (alternativa a prompt)
  contexto?: string; // datos extra (JSON, texto) que la IA debe usar
  json?: boolean; // true = pide y parsea JSON
};

export type Mensaje = { role: "user" | "assistant"; content: string };

export type AskResult = { text: string; data?: unknown; demo: boolean };

export async function askAI({ system, prompt = "", messages, contexto, json }: AskOptions): Promise<AskResult> {
  const ultimo = messages?.filter((m) => m.role === "user").at(-1)?.content ?? prompt;
  const historial: Mensaje[] = messages?.length
    ? messages
    : [{ role: "user", content: contexto ? `${prompt}\n\nDATOS:\n${contexto}` : prompt }];

  if (process.env.GEMINI_API_KEY) return askGemini(system, historial, json);
  if (!process.env.ANTHROPIC_API_KEY) return demoAnswer(ultimo, json);

  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    // "low" = respuestas rápidas, ideal para demos en vivo. Sube a "medium" si necesitas más calidad.
    output_config: { effort: "low" },
    // Si la IA rechaza una petición, el servidor reintenta con otro modelo automáticamente.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system:
      (system ?? "Eres un asistente útil.") +
      " Responde siempre en español, de forma clara y breve." +
      (json ? " Devuelve SOLO un objeto JSON válido, sin texto antes ni después y sin ```." : ""),
    messages: historial,
  });

  if (response.stop_reason === "refusal") {
    return { text: "La IA no pudo responder esta solicitud. Prueba reformulándola.", demo: false };
  }

  const text = response.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();

  return { text, data: json ? parseJSON(text) : undefined, demo: false };
}

// Gemini (Google AI Studio) vía REST, sin dependencias. Modelo configurable con GEMINI_MODEL.
async function askGemini(system: string | undefined, historial: Mensaje[], json?: boolean): Promise<AskResult> {
  // Si un modelo está saturado (503/429) o tarda demasiado, prueba el siguiente.
  const principal = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const modelos = [principal, principal, "gemini-flash-lite-latest", principal, "gemini-3.5-flash"];
  const sys =
    (system ?? "Eres un asistente útil.") +
    " Responde siempre en español, de forma clara y breve." +
    (json ? " Devuelve SOLO un objeto JSON válido, sin texto antes ni después y sin ```." : "");
  let ultimoError = "";
  for (const [intento, model] of modelos.entries()) {
    if (intento) await new Promise((r) => setTimeout(r, 1200));
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: historial.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 4000,
            ...(model.startsWith("gemini-2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
            ...(json ? { responseMimeType: "application/json" } : {}),
          },
        }),
      });
      if (!res.ok) { ultimoError = `Gemini ${model} ${res.status}: ${(await res.text()).slice(0, 200)}`; console.warn(ultimoError); continue; }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim()
        || "La IA no devolvió respuesta. Prueba reformulando la pregunta.";
      return { text, data: json ? parseJSON(text) : undefined, demo: false };
    } catch (e) {
      ultimoError = `Gemini ${model}: ${(e as Error).message}`; console.warn(ultimoError);
    }
  }
  throw new Error(ultimoError);
}

function parseJSON(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/[\[{][\s\S]*[\]}]/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {}
    }
    return undefined;
  }
}

function demoAnswer(prompt: string, json?: boolean): AskResult {
  const corto = prompt.slice(0, 120);
  if (json) {
    const data = {
      resumen: `Respuesta de ejemplo para: "${corto}"`,
      items: [
        { titulo: "Opción 1", detalle: "Sugerencia simulada (modo demo)", puntaje: 92 },
        { titulo: "Opción 2", detalle: "Sugerencia simulada (modo demo)", puntaje: 81 },
        { titulo: "Opción 3", detalle: "Sugerencia simulada (modo demo)", puntaje: 74 },
      ],
    };
    return { text: JSON.stringify(data, null, 2), data, demo: true };
  }
  return {
    text:
      `🔌 Modo demo (no hay GEMINI_API_KEY configurada).\n\n` +
      `Recibí: "${corto}"\n\nAquí aparecería la respuesta de la IA. ` +
      `Agrega tu clave en .env.local para ver respuestas reales.`,
    demo: true,
  };
}
