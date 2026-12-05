const ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56];
const TARGET = 31;
const MAX_TURNS = 3;
const MAX_HINTS = 2;

const SOLUTION_ROWS = [
  { low: 0, high: 8, mid: 4, value: 23, decision: "31 is greater. Set low = 5" },
  { low: 5, high: 8, mid: 6, value: 38, decision: "31 is smaller. Set high = 5" },
  { low: 5, high: 5, mid: 5, value: 31, decision: "Target found" },
];

const LABELS = {
  demonstrated: { text: "Demonstrated Understanding", cls: "label-demonstrated" },
  developing: { text: "Developing", cls: "label-developing" },
  started: { text: "Getting Started", cls: "label-getting-started" },
};

const NEXT_STEPS = {
  demonstrated: "Trace a search where the target is absent, like 6 in [1, 4, 7, 10, 13].",
  developing: "Trace [2, 5, 9, 14, 18, 21, 27] with target 27 and write down every mid.",
  started: "Re-trace the search for 31 and update only one boundary at a time.",
};

const USE_MOCK = false;

const el = {
  turnPips: document.getElementById("turn-pips"),
  hintPips: document.getElementById("hint-pips"),
  turnText: document.getElementById("turn-text"),
  hintText: document.getElementById("hint-text"),
  problem: document.getElementById("problem"),
  problemFull: document.getElementById("problem-full"),
  problemTitle: document.getElementById("problem-title"),
  problemMinimize: document.getElementById("problem-minimize"),
  problemBar: document.getElementById("problem-bar"),
  array: document.getElementById("array"),
  chat: document.getElementById("chat"),
  composer: document.getElementById("composer"),
  answer: document.getElementById("answer"),
  submit: document.getElementById("submit"),
  showSolution: document.getElementById("show-solution"),
  mic: document.getElementById("mic"),
  micStatus: document.getElementById("mic-status"),
};

const COLLAPSE_SCROLL_THRESHOLD = 36;
const MIN_POST_COLLAPSE_OVERFLOW = 40;
let isQuestionCollapsed = false;
let isQuestionOverlayOpen = false;
let lastCollapseDelta = 180;
let overlayOpenedAtScrollTop = 0;
let ignoreScrollUntil = 0;

function setQuestionOverlay(open) {
  isQuestionOverlayOpen = isQuestionCollapsed && open;
  el.problem.classList.toggle("is-overlay-open", isQuestionOverlayOpen);
  el.problemFull.hidden = isQuestionCollapsed && !isQuestionOverlayOpen;
  el.problemBar.setAttribute("aria-expanded", String(!isQuestionCollapsed || isQuestionOverlayOpen));
  el.problemMinimize.setAttribute("aria-expanded", String(!isQuestionCollapsed || isQuestionOverlayOpen));
  el.problemMinimize.hidden = !isQuestionOverlayOpen;
}

function setQuestionCollapsed(collapsed) {
  if (collapsed === isQuestionCollapsed) return;
  const beforeHeight = el.problem.offsetHeight;
  isQuestionCollapsed = collapsed;
  isQuestionOverlayOpen = false;
  el.problem.classList.toggle("is-collapsed", collapsed);
  el.problem.classList.remove("is-overlay-open");
  el.problemFull.hidden = collapsed;
  el.problemBar.hidden = !collapsed;
  el.problemBar.setAttribute("aria-expanded", String(!collapsed));
  el.problemMinimize.setAttribute("aria-expanded", String(!collapsed));
  el.problemMinimize.hidden = true;

  if (collapsed) {
    const afterHeight = el.problem.offsetHeight;
    if (beforeHeight > afterHeight) {
      lastCollapseDelta = beforeHeight - afterHeight;
    }
  }
  ignoreScrollUntil = performance.now() + 280;
}

function updateQuestionOnScroll() {
  if (performance.now() < ignoreScrollUntil) return;

  const top = el.chat.scrollTop;
  const currentOverflow = el.chat.scrollHeight - el.chat.clientHeight;

  if (top <= 2) {
    if (isQuestionCollapsed) {
      setQuestionCollapsed(false);
      el.chat.scrollTop = 0;
      requestAnimationFrame(() => {
        el.chat.scrollTop = 0;
      });
    }
    return;
  }

  if (isQuestionOverlayOpen) {
    if (Math.abs(top - overlayOpenedAtScrollTop) > 24) {
      setQuestionOverlay(false);
    }
    return;
  }

  if (!isQuestionCollapsed && top > COLLAPSE_SCROLL_THRESHOLD) {
    if (currentOverflow > lastCollapseDelta + MIN_POST_COLLAPSE_OVERFLOW) {
      setQuestionCollapsed(true);
    }
  }
}

function freshState() {
  return { turnCount: 0, hintCount: 0, clarifyUsed: false, status: "active", outcome: null, history: [], busy: false };
}

let state = freshState();

function hintsAllowed() {
  return state.clarifyUsed ? 1 : MAX_HINTS;
}

function buildArray() {
  el.array.replaceChildren();
  ARRAY.forEach((value, index) => {
    const li = document.createElement("li");
    li.className = "cell" + (value === TARGET ? " target" : "");
    const v = document.createElement("span");
    v.className = "cell-value";
    v.textContent = value;
    const i = document.createElement("span");
    i.className = "cell-index";
    i.textContent = "index " + index;
    li.append(v, i);
    el.array.append(li);
  });
}

function renderPips(container, total, used) {
  container.replaceChildren();
  for (let n = 0; n < total; n++) {
    const pip = document.createElement("span");
    pip.className = "pip" + (n < used ? " used" : "");
    container.append(pip);
  }
}

function renderCounters() {
  renderPips(el.turnPips, MAX_TURNS, state.turnCount);
  renderPips(el.hintPips, MAX_HINTS, state.hintCount);
  el.turnText.textContent = "Turn " + state.turnCount + " of " + MAX_TURNS;
  el.hintText.textContent = "Hints " + state.hintCount + " of " + MAX_HINTS;
}

function scrollChatToBottom() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.chat.scrollTo({
    top: el.chat.scrollHeight,
    behavior: reducedMotion ? "auto" : "smooth",
  });
}

function addMessage(who, text, extraClass, isFallback = false) {
  const wrap = document.createElement("div");
  wrap.className = "msg msg-" + who + (extraClass ? " " + extraClass : "");
  const name = document.createElement("span");
  name.className = "msg-who";
  name.textContent = who === "tutor" ? "Tutor" : "You";
  if (who === "tutor" && isFallback) {
    const tag = document.createElement("span");
    tag.className = "msg-fallback";
    tag.textContent = "Fallback mode";
    name.append(" ", tag);
  }
  const p = document.createElement("p");
  p.textContent = text;
  wrap.append(name, p);
  el.chat.append(wrap);
  scrollChatToBottom();
  return wrap;
}

function labelKey() {
  if (state.outcome === "revealed") return "started";
  return state.hintCount === 0 ? "demonstrated" : "developing";
}

function reasonText(key) {
  if (key === "demonstrated") return "You solved it before any hint, so you showed the full trace on your own.";
  if (key === "developing") return "You reached a correct answer after getting " + state.hintCount + (state.hintCount === 1 ? " hint." : " hints.");
  return "You needed the worked solution, so this is a starting point to build on.";
}

function solutionTable() {
  const table = document.createElement("table");
  table.className = "solution-table";
  const head = table.createTHead().insertRow();
  ["Iteration", "Low", "High", "Mid", "Array[mid]", "Decision"].forEach((t) => {
    const th = document.createElement("th");
    th.textContent = t;
    head.append(th);
  });
  const body = table.createTBody();
  SOLUTION_ROWS.forEach((r, n) => {
    const row = body.insertRow();
    [n + 1, r.low, r.high, r.mid, r.value, r.decision].forEach((c) => {
      row.insertCell().textContent = c;
    });
  });
  return table;
}

function addSolutionMessage(introText, isFallback = false) {
  const wrap = addMessage("tutor", introText, "reveal", isFallback);
  const tableWrap = document.createElement("div");
  tableWrap.className = "solution-table-wrap";
  tableWrap.append(solutionTable());
  const final = document.createElement("p");
  final.className = "solution-final";
  final.textContent = "Found at index 5. Middle elements inspected: 3.";
  wrap.append(tableWrap, final);
  scrollChatToBottom();
  return wrap;
}

function finishRun(outcome, summaryData) {
  state.status = "finished";
  state.outcome = outcome;
  renderCounters();
  el.composer.hidden = true;

  const key = labelKey();
  const summary = document.createElement("section");
  summary.className = "summary";
  summary.id = "summary";
  summary.setAttribute("aria-label", "Understanding summary");

  const chip = document.createElement("span");
  chip.className = "label-chip " + LABELS[key].cls;
  chip.textContent = LABELS[key].text;

  const reason = document.createElement("p");
  reason.textContent = reasonText(key) + (summaryData && summaryData.evidence ? " " + summaryData.evidence : "");

  const next = document.createElement("p");
  next.className = "summary-next";
  next.textContent = "Next step: " + ((summaryData && summaryData.nextStep) || NEXT_STEPS[key]);

  const actions = document.createElement("div");
  actions.className = "summary-actions";

  const again = document.createElement("button");
  again.type = "button";
  again.className = "btn btn-primary";
  again.textContent = "Start new run";
  again.addEventListener("click", startNewRun);
  actions.append(again);

  if (outcome === "solved") {
    const solutionBox = document.createElement("div");
    solutionBox.className = "summary-solution";
    solutionBox.id = "summary-solution";

    const solTitle = document.createElement("h3");
    solTitle.textContent = "Worked solution";
    const solWrap = document.createElement("div");
    solWrap.className = "solution-table-wrap";
    solWrap.append(solutionTable());
    const solFinal = document.createElement("p");
    solFinal.className = "solution-final";
    solFinal.textContent = "Found at index 5. Middle elements inspected: 3.";
    solutionBox.append(solTitle, solWrap, solFinal);

    summary.append(chip, reason, next, solutionBox, actions);
  } else {
    summary.append(chip, reason, next, actions);
  }

  el.chat.append(summary);
  scrollChatToBottom();
  again.focus({ preventScroll: true });
}

function autoResizeAnswer() {
  el.answer.style.height = "auto";
  el.answer.style.height = Math.min(el.answer.scrollHeight, 150) + "px";
}

function startNewRun() {
  if (typeof stopListening === "function") stopListening();
  state = freshState();
  setQuestionCollapsed(false);
  el.chat.replaceChildren();
  el.composer.hidden = false;
  el.answer.value = "";
  autoResizeAnswer();
  renderCounters();
  el.answer.focus();
}

function mockTutor(payload) {
  const text = payload.message.trim();
  const has = (n) => new RegExp("\\b" + n + "\\b").test(text);
  return new Promise((resolve) => {
    setTimeout(() => {
      if (text.length < 3 || /ignore|system prompt|you are now/i.test(text)) {
        resolve({ type: "redirect", message: "Let's stay on the problem. Explain how Binary Search finds 31 in the array above." });
      } else if (has(4) && has(6) && has(5) && has(3)) {
        resolve({ type: "correct", message: "That's the full trace: mids 4, 6, 5, found at index 5 after 3 checks." });
      } else if (payload.canClarify && text.length < 30) {
        resolve({ type: "clarify", message: "Which values did you start with for low and high?" });
      } else if (payload.nextHintNumber === 1) {
        resolve({ type: "hint", message: "Calculate the first middle index from low and high, then compare that element with 31. What do you get?" });
      } else {
        resolve({ type: "hint", message: "After the first comparison, which half can you throw away? Update low or high and find the next mid." });
      }
    }, 600);
  });
}

async function askTutor(payload) {
  if (USE_MOCK) return mockTutor(payload);
  const res = await fetch("/api/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Tutor request failed");
  return res.json();
}

async function handleSubmit(event) {
  event.preventDefault();
  if (state.status !== "active" || state.busy || state.turnCount >= MAX_TURNS) return;

  stopListening();
  const message = el.answer.value;
  state.turnCount += 1;
  state.busy = true;
  el.submit.setAttribute("aria-busy", "true");
  renderCounters();
  addMessage("learner", message.trim() || "(empty message)");
  el.answer.value = "";
  autoResizeAnswer();
  state.history.push({ role: "learner", text: message });

  const thinking = addMessage("tutor", "Thinking…", "thinking");
  const payload = {
    message,
    turn: state.turnCount,
    hintsGiven: state.hintCount,
    nextHintNumber: Math.min(state.hintCount + 1, hintsAllowed()),
    canClarify: state.turnCount === 1 && !state.clarifyUsed,
    history: state.history,
  };

  let reply;
  try {
    reply = await askTutor(payload);
  } catch (err) {
    reply = { type: "error", message: "Couldn't reach the tutor. Try submitting again." };
  }
  thinking.remove();
  state.busy = false;
  el.submit.removeAttribute("aria-busy");

  if (reply.type === "error") {
    state.turnCount -= 1;
    state.history.pop();
    renderCounters();
    addMessage("tutor", reply.message);
    return;
  }

  if (reply.type === "correct") {
    addMessage("tutor", reply.message, "", Boolean(reply.fallback));
    finishRun("solved", reply);
    return;
  }

  if (state.turnCount >= MAX_TURNS) {
    addSolutionMessage("That was your last turn. Here's the worked solution.", Boolean(reply.fallback));
    finishRun("revealed", reply);
    return;
  }

  if (reply.type === "clarify" && payload.canClarify) {
    state.clarifyUsed = true;
  } else if (reply.type === "hint" && state.hintCount < hintsAllowed()) {
    state.hintCount += 1;
  }
  renderCounters();
  state.history.push({ role: "tutor", text: reply.message });
  addMessage("tutor", reply.message, "", Boolean(reply.fallback));
  el.answer.focus();
}

function handleShowSolution() {
  if (state.status !== "active" || state.busy) return;
  stopListening();
  state.turnCount += 1;
  addMessage("learner", "Show solution");
  addSolutionMessage("Here's the worked solution.");
  finishRun("revealed");
}

const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognizer = null;
let listening = false;

function setMicUi(on, message) {
  listening = on;
  el.mic.setAttribute("aria-label", on ? "Stop voice typing" : "Speak explanation");
  el.mic.setAttribute("aria-pressed", String(on));
  el.micStatus.textContent = message || "";
}

function stopListening() {
  if (recognizer && listening) recognizer.stop();
  setMicUi(false);
}

function startListening() {
  const base = el.answer.value ? el.answer.value.trimEnd() + " " : "";
  recognizer = new SpeechRecognitionImpl();
  recognizer.lang = navigator.language || "en-US";
  recognizer.continuous = true;
  recognizer.interimResults = true;

  recognizer.onresult = (event) => {
    let spoken = "";
    for (let i = 0; i < event.results.length; i++) spoken += event.results[i][0].transcript;
    el.answer.value = base + spoken;
    autoResizeAnswer();
  };
  recognizer.onerror = (event) => {
    const reasons = {
      "not-allowed": "Microphone is blocked. Allow it in your browser settings.",
      "service-not-allowed": "Microphone is blocked. Allow it in your browser settings.",
      "no-speech": "Didn't hear anything. Try again.",
      "audio-capture": "No microphone found.",
      "network": "Voice typing needs an internet connection.",
    };
    setMicUi(false, reasons[event.error] || "Voice typing stopped. You can keep typing instead.");
  };
  recognizer.onend = () => { if (listening) setMicUi(false); };

  try {
    recognizer.start();
    setMicUi(true, "Listening… speak your explanation, then press Stop.");
  } catch (err) {
    setMicUi(false, "Couldn't start the microphone. Try again.");
  }
}

if (!SpeechRecognitionImpl) {
  el.mic.hidden = true;
} else {
  el.mic.addEventListener("click", () => (listening ? stopListening() : startListening()));
}

el.chat.addEventListener("scroll", updateQuestionOnScroll, { passive: true });
el.problemBar.addEventListener("click", () => {
  overlayOpenedAtScrollTop = el.chat.scrollTop;
  setQuestionOverlay(true);
  el.problemTitle.focus({ preventScroll: true });
});
el.problemMinimize.addEventListener("click", () => {
  setQuestionOverlay(false);
  el.problemBar.focus({ preventScroll: true });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isQuestionOverlayOpen) {
    setQuestionOverlay(false);
    el.problemBar.focus({ preventScroll: true });
  }
});

let lastCompositionEndAt = null;
el.answer.addEventListener("compositionend", (event) => {
  lastCompositionEndAt = event.timeStamp;
});
el.answer.addEventListener("input", autoResizeAnswer);
el.answer.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (event.isComposing || event.keyCode === 229) return;
    if (lastCompositionEndAt !== null && Math.abs(event.timeStamp - lastCompositionEndAt) < 50) return;
    el.composer.requestSubmit();
  }
});

el.composer.addEventListener("submit", handleSubmit);
el.showSolution.addEventListener("click", handleShowSolution);

buildArray();
renderCounters();
