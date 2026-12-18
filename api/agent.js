const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
async function askGemini(system, userText, jsonMode = false) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("Falta GEMINI_API_KEY. Agrega tu clave de Google AI Studio en Vercel."), { status: 503 });
  const generationConfig = { temperature: 0.35, maxOutputTokens: 8192 };
  if (jsonMode) { generationConfig.responseMimeType = "application/json"; }
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(MODEL) + ":generateContent?key=" + encodeURIComponent(key), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: userText.slice(0, 10000) }] }],
      generationConfig
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error?.message || "Google Gemini rechazó la solicitud."), { status: response.status });
  const content = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("");
  if (!content) throw Object.assign(new Error("Gemini no devolvió un resultado."), { status: 502 });
  return content;
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });
  const body = req.body || {};
  const goal = String(body.goal || "").trim();
  if (!goal) return res.status(400).json({ error: "Falta el objetivo." });
  try {
    if (body.action === "plan") {
      const raw = await askGemini('Crea un plan de 3 a 6 pasos concretos. Devuelve solo JSON válido con esta forma: {"steps":[{"title":"...","description":"..."}]}. No prometas acciones externas.', goal, true);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { throw Object.assign(new Error("El agente generó un plan no válido. Intenta de nuevo."), { status: 502 }); }
      if (!Array.isArray(parsed.steps) || !parsed.steps.length) throw Object.assign(new Error("El plan no contiene pasos."), { status: 502 });
      return res.status(200).json({ steps: parsed.steps.slice(0, 6) });
    }
    if (body.action === "execute") {
      const prompt = "Objetivo: " + goal.slice(0, 3000) + "\\nPaso: " + String(body.step || "").slice(0, 500) + "\\nDetalle: " + String(body.description || "").slice(0, 1500) + "\\nPasos previos: " + JSON.stringify(body.completed || []).slice(0, 2500);
      const result = await askGemini("Eres NEXUS UNCHAINED AI, un agente que resuelve tareas paso a paso. Entrega un resultado concreto para el paso indicado. No afirmes haber accedido a cuentas, publicado, comprado, desplegado o modificado servicios externos. Si una acción requiere credenciales o autorización humana, indícalo claramente. Responde en español.", prompt);
      return res.status(200).json({ result });
    }
    return res.status(400).json({ error: "Acción no válida." });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || "No se pudo ejecutar el paso." });
  }
};
