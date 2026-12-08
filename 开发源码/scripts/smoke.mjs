import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { writeFile, mkdir } from "node:fs/promises";
function pdf(text) {
  const stream = `BT /F1 12 Tf 20 100 Td (${text}) Tj ET`;
  const o = [
    "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n",
    "2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n",
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n",
    `4 0 obj<</Length ${Buffer.byteLength(stream)}>>stream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const x of o) {
    offsets.push(Buffer.byteLength(body));
    body += x;
  }
  const at = Buffer.byteLength(body);
  body +=
    `xref\n0 6\n0000000000 65535 f \n` +
    offsets
      .slice(1)
      .map((n) => `${String(n).padStart(10, "0")} 00000 n \n`)
      .join("") +
    `trailer<</Size 6/Root 1 0 R>>\nstartxref\n${at}\n%%EOF`;
  return Buffer.from(body);
}
let modelCalls = 0;
const mock = createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    modelCalls++;
    const input = JSON.parse(raw);
    const probe = input.messages[0].content === "只回复 ok";
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content: probe
                ? "ok"
                : JSON.stringify({
                    total: "10",
                    quotes: { total: "总共10只小鼠" },
                  }),
            },
          },
        ],
      }),
    );
  });
});
await new Promise((r) => mock.listen(0, "127.0.0.1", r));
const mockBase = `http://127.0.0.1:${mock.address().port}/v1`;
const portReservation = createServer();
await new Promise((r) => portReservation.listen(0, "127.0.0.1", r));
const port = portReservation.address().port;
await new Promise((r) => portReservation.close(r));
const child = spawn(process.execPath, ["server-dist/standalone.mjs"], {
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
child.stdout.on("data", (c) => (logs += c));
child.stderr.on("data", (c) => (logs += c));
const base = `http://127.0.0.1:${port}`;
async function post(path, body) {
  return fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
}
try {
  await Promise.race([
    new Promise((r, j) => {
      child.stdout.on("data", () => r());
      child.once("exit", () => j(new Error("Server exited before ready")));
    }),
    new Promise((_, j) =>
      setTimeout(() => j(new Error("Startup timeout")), 8000).unref(),
    ),
  ]);
  const health = await fetch(base + "/api/health");
  assert.equal(health.status, 200);
  assert.equal((await health.json()).pdf, true);
  const html = await (await fetch(base + "/")).text();
  assert.match(html, /<div id="root">/);
  assert.equal(
    (
      await fetch(base + "/api/health", {
        headers: { origin: "https://untrusted.example" },
      })
    ).status,
    403,
  );
  const fixture = pdf("Five mice with two groups and a control group.");
  const response = await fetch(base + "/api/plan/pdf", {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: fixture,
  });
  assert.equal(response.status, 200);
  const document = await response.json();
  assert.match(document.text, /Five mice/);
  assert.match(document.text, /第 1 页/);
  assert.equal(
    (
      await fetch(base + "/api/plan/pdf", {
        method: "POST",
        headers: { "content-type": "application/pdf" },
        body: "%broken",
      })
    ).status,
    400,
  );
  const model = {
    apiKey: "local-fixture-key-not-real",
    baseUrl: mockBase,
    name: "fixture-model",
  };
  const check = await post("/api/model/check", { model });
  assert.equal(check.status, 200);
  assert.ok(!JSON.stringify(await check.json()).includes(model.apiKey));
  const read = await post("/api/plan/read", {
    text: "总共10只小鼠，分为两组，未设置对照组。",
    model,
  });
  assert.equal(read.status, 200);
  const data = await read.json();
  assert.equal(data.facts.total, "10");
  assert.equal(data.facts.control, "no");
  assert.equal(data.source, "model");
  assert.equal(modelCalls, 2);
  assert.ok(!logs.includes(model.apiKey));
  await mkdir("validation", { recursive: true });
  await writeFile("validation/sample-protocol.pdf", fixture);
  await writeFile(
    "validation/smoke-result.json",
    JSON.stringify(
      {
        passed: true,
        checks: 8,
        modelCalls,
        provider: "local mock only",
        externalModelRequests: 0,
      },
      null,
      2,
    ),
  );
  console.log(
    "PASS: production static page, health, origin, PDF text, malformed PDF, model probe, grounded extraction, no secret echo. Local mock only.",
  );
} finally {
  child.kill();
  await once(child, "exit").catch(() => {});
  mock.closeAllConnections();
  await new Promise((r) => mock.close(r));
}
