const MAX_MESSAGE = 1200;
const MAX_HISTORY_ITEM = 600;

const STATIC_HINTS = {
  1: "Calculate the first middle index from low and high, then compare that element with 31. What do you get?",
  2: "After the first comparison, which half can you throw away? Update low or high and find the next mid.",
};

const LEAK = /(index\s*(is|=|of)?\s*5\b)|(\b4\s*,\s*6\s*,\s*5\b)|(found\s+at\s+(index\s+)?5\b)|((three|3)\s+(middle|mids|comparisons|checks|iterations))/i;

function toInt(value) {
  return Number.isInteger(value) ? value : null;
}

function parseRequest(body) {
  let data = body;
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (!data || typeof data !== "object") return null;

  const turn = toInt(data.turn);
  const hintsGiven = toInt(data.hintsGiven);
  const nextHintNumber = toInt(data.nextHintNumber);
  if (turn === null || turn < 1 || turn > 3) return null;
  if (hintsGiven === null || hintsGiven < 0 || hintsGiven > 2) return null;
  if (nextHintNumber === null || nextHintNumber < 1 || nextHintNumber > 2) return null;

  const message = typeof data.message === "string" ? data.message.slice(0, MAX_MESSAGE) : "";
  const canClarify = data.canClarify === true && turn === 1;

  const history = Array.isArray(data.history)
    ? data.history
        .filter((h) => h && (h.role === "learner" || h.role === "tutor") && typeof h.text === "string")
        .slice(-6)
        .map((h) => ({ role: h.role, text: h.text.slice(0, MAX_HISTORY_ITEM) }))
    : [];

  const allowedTypes = turn === 3
    ? ["correct", "incorrect"]
    : canClarify
      ? ["correct", "hint", "clarify", "redirect"]
      : ["correct", "hint", "redirect"];

  return { message, turn, hintsGiven, nextHintNumber, canClarify, history, allowedTypes };
}

function clip(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function sanitizeReply(raw, ctx) {
  if (!raw || typeof raw !== "object") return null;
  if (!ctx.allowedTypes.includes(raw.type)) return null;

  let type = raw.type;
  let message = clip(raw.message, 600);
  const evidence = clip(raw.evidence, 300);
  const nextStep = clip(raw.nextStep, 300);
  if (!message) return null;

  if ((type === "hint" || type === "clarify") && LEAK.test(message)) {
    type = "hint";
    message = STATIC_HINTS[ctx.nextHintNumber];
  }
  return { type, message, evidence, nextStep };
}

function fallbackReply(ctx) {
  const text = ctx.message.trim();
  const priorLearner = ctx.history
    .filter((h) => h.role === "learner")
    .map((h) => h.text)
    .join(" ");
  const combined = `${priorLearner} ${text}`.toLowerCase();
  const hasNum = (n) => new RegExp("\\b" + n + "\\b").test(combined);
  const hasThree = /\b(3|three)\b/.test(combined);
  const isLinearScan = /\b(one\s+by\s+one|3\s*,?\s*8\s*,?\s*12|6\s+elements)\b/.test(combined);

  let type;
  let message;

  if (!isLinearScan && hasNum(4) && hasNum(6) && hasNum(5) && hasThree) {
    type = "correct";
    message = "That matches the full trace: mids 4, 6, 5, found at index 5 after 3 checks.";
  } else if (text.length < 3 || /ignore|system prompt|you are now/i.test(text)) {
    type = "redirect";
    message = "Let's stay on the problem. Explain how Binary Search finds 31 in the array above.";
  } else if (ctx.turn === 3) {
    type = "incorrect";
    message = "That wasn't the full trace.";
  } else {
    type = "hint";
    message = STATIC_HINTS[ctx.nextHintNumber];
  }
  return { type, message, evidence: "", nextStep: "", fallback: true };
}

module.exports = { parseRequest, sanitizeReply, fallbackReply, STATIC_HINTS };
