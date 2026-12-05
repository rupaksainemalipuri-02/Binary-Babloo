# AI Learning Companion — Binary Search Tutor

An interactive Socratic AI tutor grounded strictly in the **Binary Search Concept Card** (`Teach, Don't Tell`). It evaluates learner reasoning across up to 3 turns, asks at most 1 neutral clarifying question, gives up to 2 progressive hints tailored to the learner's misconception, and ends every run with an evidence-based understanding label, worked solution, and personalized next step.

## Project Structure

```
MentorAI/
├─ public/        index.html, styles.css, app.js   (the UI)
├─ api/tutor.js   (POST /api/tutor serverless & Node endpoint)
├─ lib/           concept.js, prompt.js, gemini.js, guard.js
├─ server.js      (local dev server)
├─ tests/         guard.test.js, tutor.test.js, server.test.js
├─ package.json, .env.example, .gitignore
```

## Technology Stack

- **Frontend**: Vanilla HTML5, CSS, and JavaScript (scroll-collapsing sticky question bar with click-to-expand overlay, unified chat/solution/summary stream, pill-shaped composer with IME-safe Enter submission and optional Web Speech API voice typing)
- **Backend / API**: Zero-dependency Node.js (`>=20`) local dev server (`server.js`) and Vercel-compatible serverless endpoint (`api/tutor.js`)
- **AI Integration**: Google Gemini API (`gemini-3.1-flash-lite-preview` with automatic failover across `gemini-3-flash-preview` and `gemini-3.5-flash-lite` via `generateContent` + `responseSchema`)
- **Testing**: Built-in `node --test`

## Setup Instructions

1. Copy `.env.example` to `.env` and add your free-tier Gemini API key:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-3.1-flash-lite-preview
   ```
   > **Security**: `GEMINI_API_KEY` is read strictly on the server (`server.js` / `lib/gemini.js`) and sent via the `x-goog-api-key` header. It is never exposed in browser code or responses.

2. Start the local server:
   ```bash
   npm run dev
   ```
   (Or `npm start`.) Open `http://localhost:3000`.

3. Run automated tests:
   ```bash
   npm test
   ```

## AI Integration, Prompt Structure & Interaction Flow

- **Concept Card Grounding (`lib/concept.js`)**: Holds the Binary Search learning objective, notes, `[3, 8, 12, 17, 23, 31, 38, 42, 56]` target `31` problem, reference trace, and evaluation checkpoints.
- **Prompt & Structured JSON (`lib/prompt.js`)**: Embeds the Concept Card as the sole source of truth, wraps untrusted learner text in `<learner_answer>` tags, evaluates across full conversation history (`Learner:` + `Tutor:` turns), forbids external topics or mastery percentages, and enforces structured JSON output (`type`, `message`, `evidence`, `nextStep`) via Gemini `responseSchema`.
- **Application-Enforced Flow (`lib/guard.js`)**:
  - **Max 3 turns** per run (including empty, off-topic, and prompt-injection messages).
  - **Max 1 neutral clarifying question** (Turn 1 only; does not count as a hint and does not lower `Demonstrated Understanding`).
  - **Max 2 progressive hints** (with answer-leak guard checking hints/clarifications against premature reveals).
  - **Worked Solution + Understanding Summary**: Displayed immediately at run completion (both when solved and on Turn 3 / `Show solution`), alongside `Demonstrated Understanding`, `Developing`, or `Getting Started` and a `Start new run` reset control.
- **Fallback Mode (`lib/gemini.js` & `lib/guard.js`)**: Used only when `GEMINI_API_KEY` is missing or all Gemini requests fail; responses are explicitly tagged with `fallback: true` and a visible `Fallback mode` badge in the UI.

## Known Limitations

- Run state lives in browser memory during a session (`Start new run` resets cleanly); no personal data is collected or persisted.
- Web Speech API voice typing (`Speak`) is shown only in browsers supporting `SpeechRecognition` / `webkitSpeechRecognition`.
- Free-tier Gemini quota or transient high-demand limits apply under heavy usage, triggering clearly labelled Fallback Mode when unavailable.
