import { describe, it, expect, afterEach } from "vitest";
import { createAppServer } from "./http-app";
import type { Server } from "node:http";
let server: Server;
afterEach(async () => {
  if (server)
    await new Promise<void>((r) => {
      server.closeAllConnections();
      server.close(() => r());
    });
});
async function start() {
  server = createAppServer();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}
describe("生产本机HTTP服务", () => {
  it("生产健康检查、方法、媒体格式与跨来源边界", async () => {
    const base = await start();
    expect((await (await fetch(base + "/api/health")).json()).ok).toBe(true);
    expect((await fetch(base + "/api/plan/pdf")).status).toBe(405);
    expect(
      (await fetch(base + "/api/plan/audit", { method: "POST", body: "{}" }))
        .status,
    ).toBe(415);
    expect(
      (
        await fetch(base + "/api/plan/audit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await fetch(base + "/api/health", {
          headers: { origin: "https://external.example" },
        })
      ).status,
    ).toBe(403);
  });
  it("生产API可执行自检，未知接口不返回HTML", async () => {
    const base = await start();
    const response = await fetch(base + "/api/plan/prefill", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "使用五只小鼠，分为两组，未设置对照组。" }),
    });
    expect(response.status).toBe(200);
    expect((await response.json()).facts.total).toBe("5");
    const unknown = await fetch(base + "/api/not-found");
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get("content-type")).toContain("application/json");
  });
});
