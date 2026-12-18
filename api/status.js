module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const geminiKey = process.env.GEMINI_API_KEY;
  return res.status(200).json({
    ok: true,
    configured: Boolean(geminiKey),
    provider: geminiKey ? "Google Gemini Interactions" : "not_configured",
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    capabilities: ["agent_loop", "google_search", "code_execution", "url_context"]
  });
};
