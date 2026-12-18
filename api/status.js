module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const gatewayKey = process.env.MODEL_API_KEY || process.env.AI_GATEWAY_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const configured = Boolean(gatewayKey || geminiKey);
  return res.status(200).json({
    ok: true,
    configured,
    provider: gatewayKey ? "Vercel AI Gateway" : (geminiKey ? "Gemini" : "not_configured"),
    model: process.env.MODEL_NAME || process.env.GEMINI_MODEL || "openai/gpt-4o-mini"
  });
};