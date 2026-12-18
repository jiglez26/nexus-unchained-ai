const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
async function askGemini(system, messages) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("Falta GEMINI_API_KEY. Agrega tu clave de Google AI Studio en Vercel."), { status: 503 });
  const contents = messages.map(m => ({
    role: m.role === "assistant" || m.role === "model" ? "model" : "user",
    parts: [{ text: String(m.content || "").slice(0, 12000) }]
  }));
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(MODEL) + ":generateContent?key=" + encodeURIComponent(key), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature: 0.65, maxOutputTokens: 8192 }
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error?.message || "Google Gemini rechazó la solicitud."), { status: response.status });
  const answer = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("");
  if (!answer) throw Object.assign(new Error("Gemini no devolvió una respuesta."), { status: 502 });
  return answer;
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });
  const body = req.body || {};
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length) return res.status(400).json({ error: "Escribe un mensaje primero." });
  const mode = String(body.mode || "chat");
  const system = mode === "builder"
    ? "Eres NEXUS UNCHAINED AI, arquitecto web experto. Responde en español. Genera soluciones web completas, accesibles, adaptables a móviles y listas para implementar. Incluye código cuando sea útil."
    : mode === "coding"
    ? "Eres NEXUS UNCHAINED AI, ingeniero de software senior. Responde en español. Produce código seguro, completo y ejecutable; explica archivos, instalación y pruebas."
    : "Eres NEXUS UNCHAINED AI. Responde en español, con claridad y precisión. No afirmes haber realizado acciones externas que no ejecutaste.";
  try {
    const safeMessages = messages.slice(-20).map(m => ({
      role: m.role === "assistant" || m.role === "model" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 12000)
    }));
    const reply = await askGemini(system, safeMessages);
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || "No se pudo procesar el mensaje." });
  }
};
