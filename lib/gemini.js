const dns = require("node:dns");

if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const DEPRECATED_MODELS = new Set([
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
]);

const FALLBACK_MODELS = [
  "gemini-3.1-flash-lite-preview",
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
];

function getCandidateModels() {
  const configured = (process.env.GEMINI_MODEL || "").trim();
  const list = [];
  if (configured && !DEPRECATED_MODELS.has(configured)) {
    list.push(configured);
  }
  for (const m of FALLBACK_MODELS) {
    if (!list.includes(m)) list.push(m);
  }
  return list;
}

async function requestModel(model, key, { system, user, allowedTypes }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 2048,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            type: { type: "STRING", enum: allowedTypes },
            message: { type: "STRING" },
            evidence: { type: "STRING" },
            nextStep: { type: "STRING" },
          },
          required: ["type", "message", "evidence", "nextStep"],
        },
      },
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error("Gemini HTTP " + res.status + " (" + model + "): " + body.slice(0, 240));
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const answerPart = parts.find((p) => typeof p.text === "string" && !p.thought) || parts[0];
  const text = answerPart && answerPart.text;
  if (!text) throw new Error("Empty Gemini response (" + model + ")");
  return JSON.parse(text);
}

async function callGemini(params) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key || key === "your_key_here") {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const models = getCandidateModels();
  let lastErr = null;
  for (const model of models) {
    const started = Date.now();
    try {
      return await requestModel(model, key, params);
    } catch (err) {
      const reason =
        err?.name === "TimeoutError" || err?.name === "AbortError"
          ? `Timeout after ${Date.now() - started}ms (${model})`
          : `${err?.message || "Unknown error"} (${model})`;
      console.warn("[gemini]", reason);
      lastErr = new Error(reason);
    }
  }
  throw lastErr || new Error("All Gemini models failed");
}

module.exports = { callGemini, getCandidateModels };
