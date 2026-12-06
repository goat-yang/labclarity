import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig, type Plugin } from "vitest/config";

const MODEL_KEYS = [
  "LABCLARITY_MODEL_API_KEY",
  "LABCLARITY_MODEL_BASE_URL",
  "LABCLARITY_MODEL_NAME",
  "LLM_API_KEY",
  "LLM_BASE_URL",
  "LLM_MODEL",
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OPENAI_MODEL",
];

function send(res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (body: string) => void }, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

async function readBytes(req: AsyncIterable<Uint8Array | string>, limit: number) {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    const piece = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += piece.length;
    if (bytes > limit) return null;
    chunks.push(piece);
  }
  return Buffer.concat(chunks);
}

function labclarityApi(): Plugin {
  return {
    name: "labclarity-api",
    apply: "serve",
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), "");
      for (const key of MODEL_KEYS) {
        if (env[key] && !process.env[key]) process.env[key] = env[key];
      }
      server.middlewares.use(async (req, res, next) => {
        const route = req.url?.split("?")[0] ?? "";
        if (!route.startsWith("/api/")) return next();
        try {
          const mod = (await server.ssrLoadModule("/src/server/handle.ts")) as {
            handleApi: (method: string, path: string, body: unknown) => Promise<{ status: number; body: unknown }>;
            handlePdf: (bytes: Uint8Array) => Promise<{ status: number; body: unknown }>;
          };
          if (route === "/api/plan/pdf") {
            if (req.method !== "POST") {
              send(res, 405, { error: "这个接口不接受该请求方法" });
              return;
            }
            const file = await readBytes(req, 8_000_000);
            if (!file) {
              send(res, 413, { error: "PDF 超过 8 MB" });
              return;
            }
            const result = await mod.handlePdf(file);
            send(res, result.status, result.body);
            return;
          }
          let payload: unknown = null;
          if (req.method === "POST") {
            const raw = await readBytes(req, 200_000);
            if (!raw) {
              send(res, 413, { error: "请求体过大" });
              return;
            }
            const text = raw.toString("utf8");
            if (text) {
              try {
                payload = JSON.parse(text);
              } catch {
                send(res, 400, { error: "请求体不是 JSON" });
                return;
              }
            }
          }
          const result = await mod.handleApi(req.method ?? "GET", route, payload);
          send(res, result.status, result.body);
        } catch {
          send(res, 500, { error: "规则服务暂时不能计算" });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), labclarityApi()],
  base: "./",
  optimizeDeps: { entries: ["index.html"] },
  build: { rollupOptions: { output: { inlineDynamicImports: true } } },
  ssr: { external: ["unpdf"] },
  server: {
    host: true,
    allowedHosts: [".loca.lt", ".trycloudflare.com"],
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
