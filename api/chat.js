const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const TOOLS = [{ type: "google_search" }, { type: "code_execution" }, { type: "url_context" }];

async function askGemini(system, messages, useTools = true) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("Falta GEMINI_API_KEY. Agrega tu clave de Google AI Studio en Vercel."), { status: 503 });
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: key, enterprise: true });
    const transcript = messages.map(m => (m.role === "assistant" ? "NEXUS" : "USUARIO") + ": " + String(m.content || "").slice(0, 12000)).join("\n\n");
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: system + "\n\n" + transcript,
      ...(useTools ? { tools: TOOLS } : {})
    });
    const answer = interaction.output_text || interaction.outputText ||
      (interaction.steps || []).filter(s => s.type === "model_output")
        .flatMap(s => s.content || []).filter(c => c.type === "text").map(c => c.text).join("\n");
    if (!answer) throw Object.assign(new Error("Gemini no devolvió texto. Estado: " + (interaction.status || "desconocido")), { status: 502 });
    return { answer, steps: (interaction.steps || []).map(s => s.type).filter(Boolean) };
  } catch (error) {
    const message = error?.message || "No se pudo conectar con Gemini Interactions API.";
    throw Object.assign(new Error(message), { status: error.status || error.statusCode || 502 });
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });
  const body = req.body || {};
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length) return res.status(400).json({ error: "Escribe un mensaje primero." });
  const mode = String(body.mode || "chat");
  const system = mode === "builder"
    ? "Eres NEXUS UNCHAINED AI, arquitecto web experto. Responde en español. Diseña soluciones web completas, accesibles, adaptables a móviles y listas para implementar. Puedes investigar documentación y validar cálculos."
    : mode === "coding"
    ? "Eres NEXUS UNCHAINED AI, ingeniero de software senior. Responde en español. Produce código seguro, completo y ejecutable; explica archivos, instalación y pruebas. Usa ejecución de código cuando ayude a verificar resultados."
    : "Eres NEXUS UNCHAINED AI, un agente autónomo de propósito general. Responde en español. Analiza objetivos, investiga en la web cuando haga falta, ejecuta cálculos y código en el entorno aislado disponible, consulta URLs públicas y verifica resultados. Distingue claramente entre lo que hiciste y lo que solo recomiendas. Nunca afirmes haber modificado cuentas o servicios externos si no ejecutaste esa acción.";
  try {
    const result = await askGemini(system, messages.slice(-20), true);
    return res.status(200).json({ reply: result.answer, toolsUsed: result.steps });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || "No se pudo procesar el mensaje." });
  }
};
