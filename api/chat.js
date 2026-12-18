const BASE = (process.env.MODEL_BASE_URL || "https://ai-gateway.vercel.sh/v1").replace(/\/$/, "");
async function askGateway(messages, model) {
  const key = process.env.MODEL_API_KEY || process.env.AI_GATEWAY_API_KEY;
  if (!key) throw Object.assign(new Error("Falta la credencial de Vercel AI Gateway."), { status: 503 });
  const response = await fetch(BASE + "/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, temperature: 0.65, max_tokens: 8192 })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error?.message || "El proveedor de IA rechazó la solicitud."), { status: response.status });
  const answer = data.choices?.[0]?.message?.content;
  if (!answer) throw Object.assign(new Error("La IA no devolvió una respuesta."), { status: 502 });
  return typeof answer === "string" ? answer : answer.map(x => x.text || "").join("");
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
    const reply = await askGateway([{ role: "system", content: system }, ...safeMessages], process.env.MODEL_NAME || "openai/gpt-4o-mini");
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || "No se pudo procesar el mensaje." });
  }
};