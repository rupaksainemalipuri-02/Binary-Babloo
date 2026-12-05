const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const test = require("node:test");
const { server } = require("../server");

function invokeServer(reqOpts) {
  return new Promise((resolve) => {
    const req = new Readable({
      read() {
        if (reqOpts.body !== undefined) {
          this.push(typeof reqOpts.body === "string" ? reqOpts.body : JSON.stringify(reqOpts.body));
        }
        this.push(null);
      },
    });
    req.method = reqOpts.method || "GET";
    req.url = reqOpts.url || "/";
    req.headers = { host: "localhost:3000" };

    const headers = new Map();
    const chunks = [];
    const res = {
      statusCode: 200,
      setHeader(k, v) { headers.set(k.toLowerCase(), v); },
      getHeader(k) { return headers.get(k.toLowerCase()); },
      end(chunk) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        const text = Buffer.concat(chunks).toString("utf8");
        resolve({ status: res.statusCode, headers, text });
      },
    };

    server.emit("request", req, res);
  });
}

test("server serves public/index.html, public/styles.css, public/app.js and /api/tutor", async () => {
  const html = await invokeServer({ method: "GET", url: "/" });
  assert.equal(html.status, 200);
  assert.ok(html.text.includes("Binary Search tutor"));

  const js = await invokeServer({ method: "GET", url: "/app.js" });
  assert.equal(js.status, 200);
  assert.ok(js.text.includes("updateQuestionOnScroll"));

  const trav = await invokeServer({ method: "GET", url: "/../package.json" });
  assert.equal(trav.status, 404);

  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const api = await invokeServer({
      method: "POST",
      url: "/api/tutor",
      body: {
        message: "mid 4, then 6, then 5, 3 middle checks",
        turn: 1,
        hintsGiven: 0,
        nextHintNumber: 1,
        canClarify: false,
        history: [],
      },
    });
    assert.equal(api.status, 200);
    assert.equal(JSON.parse(api.text).type, "correct");
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});
