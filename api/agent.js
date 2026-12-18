const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const TOOLS = [{ type: "google_search" }, { type: "code_execution" }, { type: "url_context" }];

async function askGemini(system, userText, useTools = false) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("Falta GEMINI_API_KEY. Agrega tu clave de Google AI Studio en Vercel."), { status: 503 });
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: key, enterprise: true });
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: system + "\n\n" + userText.slice(0, 12000),
      ...(useTools ? { tools: TOOLS } : {})
    });
    const answer = interaction.output_text || interaction.outputText ||
      (interaction.steps || []).filter(s => s.type === "model_output")
        .flatMap(s => s.content || []).filter(c => c.type === "text").map(c => c.text).join("\n");
    if (!answer) throw Object.assign(new Error("Gemini no devolvió un resultado. Estado: " + (interaction.status || "desconocido")), { status: 502 });
    return { answer, steps: (interaction.steps || []).map(s => s.type).filter(Boolean) };
  } catch (error) {
    throw Object.assign(new Error(error?.message || "Error en Gemini Interactions API."), { status: error.status || error.statusCode || 502 });
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });
  const body = req.body || {};
  const goal = String(body.goal || "").trim();
  if (!goal) return res.status(400).json({ error: "Falta el objetivo." });
  try {
    if (body.action === "plan") {
      const raw = await askGemini(
        'Eres el planificador de NEXUS UNCHAINED AI. Responde en español. Crea un plan de 3 a 6 pasos concretos, verificables y ordenados. Devuelve solo JSON válido con esta forma: {"steps":[{"title":"...","description":"..."}]}. No incluyas acciones externas no autorizadas.',
        goal,
        false
      );
      let parsed;
      try {
        const clean = raw.answer.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
        parsed = JSON.parse(clean);
      } catch { throw Object.assign(new Error("El agente generó un plan no válido. Intenta de nuevo."), { status: 502 }); }
      if (!Array.isArray(parsed.steps) || !parsed.steps.length) throw Object.assign(new Error("El plan no contiene pasos."), { status: 502 });
      return res.status(200).json({ steps: parsed.steps.slice(0, 6) });
    }
    if (body.action === "execute") {
      const prompt = [
        "OBJETIVO GENERAL: " + goal.slice(0, 3000),
        "PASO ACTUAL: " + String(body.step || "").slice(0, 500),
        "DETALLE: " + String(body.description || "").slice(0, 1500),
        "RESULTADOS PREVIOS: " + JSON.stringify(body.completed || []).slice(0, 2500),
        "Ejecuta el paso usando búsqueda web, análisis de URLs públicas y ejecución de código aislada cuando corresponda. Devuelve evidencia, resultado y una verificación breve. Si el paso requiere acceso a una cuenta, publicar, comprar, borrar, enviar mensajes o cambiar infraestructura, detente y explica qué autorización/conexión falta. Nunca simules que realizaste esas acciones."
      ].join("\n\n");
      const result = await askGemini(
        "Eres NEXUS UNCHAINED AI en modo agente. Resuelve tareas de forma autónoma con herramientas integradas. Responde en español. Sé preciso, informa las herramientas utilizadas y separa hechos verificados de suposiciones.",
        prompt,
        true
      );
      return res.status(200).json({ result: result.answer, toolsUsed: result.steps });
    }
    return res.status(400).json({ error: "Acción no válida." });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || "No se pudo ejecutar el paso." });
  }
};
