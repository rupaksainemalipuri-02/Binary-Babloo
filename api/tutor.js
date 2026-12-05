const { buildSystemPrompt, buildUserPrompt } = require("../lib/prompt");
const { callGemini } = require("../lib/gemini");
const { parseRequest, sanitizeReply, fallbackReply } = require("../lib/guard");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST." });
  }

  const ctx = parseRequest(req.body);
  if (!ctx) return res.status(400).json({ error: "Invalid request." });

  try {
    const raw = await callGemini({
      system: buildSystemPrompt(),
      user: buildUserPrompt(ctx),
      allowedTypes: ctx.allowedTypes,
    });
    const reply = sanitizeReply(raw, ctx);
    if (!reply) throw new Error("Model output failed validation");
    return res.status(200).json(reply);
  } catch (err) {
    console.error("tutor error:", err.message);
    return res.status(200).json(fallbackReply(ctx));
  }
};
