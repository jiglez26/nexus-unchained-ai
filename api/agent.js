const BASE = (process.env.MODEL_BASE_URL || "https://ai-gateway.vercel.sh/v1").replace(/\/$/, "");
async function ask(messages, jsonMode = false) {
  const key = process.env.MODEL_API_KEY || process.env.AI_GATEWAY_API_KEY;
  if (!key) throw Object.assign(new Error("Falta la credencial de Vercel AI Gateway."), { status: 503 });
  const payload = { model: process.env.MODEL_NAME || "openai/gpt-4o-mini", messages, temperature: 0.35, max_tokens: 8192 };
  if (jsonMode) payload.response_format = { type: "json_object" };
  const response = await fetch(BASE + "/chat/completions", {
    method: "POST", headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error?.message || "El proveedor de IA rechazó la tarea."), { status: response.status });
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw Object.assign(new Error("La IA no devolvió un resultado."), { status: 502 });
  return typeof content === "string" ? content : content.map(x => x.text || "").join("");
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });
  const body = req.body || {};
  const goal = String(body.goal || "").trim();
  if (!goal) return res.status(400).json({ error: "Falta el objetivo." });
  try {
    if (body.action === "plan") {
      const raw = await ask([{ role: "system", content: 'Crea un plan de 3 a 6 pasos concretos. Devuelve solo JSON válido con esta forma: {"steps":[{"title":"...","description":"..."}]}. No prometas acciones externas.' }, { role: "user", content: goal.slice(0, 4000) }], true);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { throw Object.assign(new Error("El agente generó un plan no válido. Intenta de nuevo."), { status: 502 }); }
      if (!Array.isArray(parsed.steps) || !parsed.steps.length) throw Object.assign(new Error("El plan no contiene pasos."), { status: 502 });
      return res.status(200).json({ steps: parsed.steps.slice(0, 6) });
    }
    if (body.action === "execute") {
      const result = await ask([
        { role: "system", content: "Eres NEXUS UNCHAINED AI, un agente que resuelve tareas paso a paso. Entrega un resultado concreto para el paso indicado. No afirmes haber accedido a cuentas, publicado, comprado, desplegado o modificado servicios externos. Si una acción requiere credenciales o autorización humana, indícalo claramente. Responde en español." },
        { role: "user", content: "Objetivo: " + goal.slice(0, 3000) + "\nPaso: " + String(body.step || "").slice(0, 500) + "\nDetalle: " + String(body.description || "").slice(0, 1500) + "\nPasos previos: " + JSON.stringify(body.completed || []).slice(0, 2500) }
      ]);
      return res.status(200).json({ result });
    }
    return res.status(400).json({ error: "Acción no válida." });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || "No se pudo ejecutar el paso." });
  }
};