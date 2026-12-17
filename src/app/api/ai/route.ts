import { askAI } from "@/lib/ai";
import { DATOS } from "@/data/mock";

// POST /api/ai  { prompt: string, json?: boolean, conDatos?: boolean }
// El "system prompt" vive aquí (servidor) para que nadie lo vea ni lo cambie desde el navegador.
const SYSTEM = `Eres el asistente de una app de delivery en Latinoamérica (restaurantes, supermercados, farmacias, repartidores).
Tu trabajo: ayudar a la persona usuaria a resolver su necesidad de forma concreta y accionable.
Si recibes DATOS, básate SOLO en ellos y no inventes productos, precios ni tiendas.`;

export async function POST(req: Request) {
  try {
    const { prompt, json, conDatos } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      return Response.json({ error: "Falta el campo 'prompt'" }, { status: 400 });
    }
    const contexto = conDatos ? JSON.stringify(DATOS) : undefined;
    const result = await askAI({ system: SYSTEM, prompt, contexto, json: !!json });
    return Response.json(result);
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Error llamando a la IA. Revisa la consola del servidor." }, { status: 500 });
  }
}
