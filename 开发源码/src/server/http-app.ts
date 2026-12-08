import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { handleApi } from "./handle";
import {runPdfJob} from "./pdf-runner";
function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(JSON.stringify(body));
}
function collect(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const timer = setTimeout(() => finish(new Error("timeout")), 15000);
    const cleanup = () => {
      clearTimeout(timer);
      req.off("data", data);
      req.off("end", end);
      req.off("error", error);
      req.off("aborted", abort);
    };
    const finish = (err?: Error) => {
      cleanup();
      if (err) {
        req.pause();
        reject(err);
      } else resolve(Buffer.concat(chunks));
    };
    const data = (part: Buffer) => {
      size += part.length;
      if (size > limit) finish(new Error("too-large"));
      else chunks.push(part);
    };
    const end = () => finish();
    const error = () => finish(new Error("read-failure"));
    const abort = () => finish(new Error("read-failure"));
    req.on("data", data);
    req.once("end", end);
    req.once("error", error);
    req.once("aborted", abort);
  });
}
export function createAppServer(staticRoot = resolve("dist")) {
  const root = resolve(staticRoot);
  return createServer(async (req, res) => {
    const host = req.headers.host || "";
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))
      return json(res, 403, { error: "仅允许本机访问" });
    if (req.headers.origin && req.headers.origin !== `http://${host}`)
      return json(res, 403, { error: "拒绝跨来源请求" });
    let pathname: string;
    try {
      pathname = decodeURIComponent(
        new URL(req.url || "/", `http://${host}`).pathname,
      );
    } catch {
      return json(res, 400, { error: "请求路径无效" });
    }
    try {
      if (pathname.startsWith("/api/")) {
        const pdf = pathname === "/api/plan/pdf";
        if (req.method === "POST") {
          const mime = (req.headers["content-type"] || "").split(";")[0].trim();
          if (pdf ? mime !== "application/pdf" : mime !== "application/json")
            return json(res, 415, {
              error: pdf ? "需要 application/pdf" : "需要 application/json",
            });
          const limit = pdf ? 8_000_000 : 200_000;
          if (Number(req.headers["content-length"]) > limit)
            return json(res, 413, { error: "请求体过大" });
          let bytes: Buffer;
          try {
            bytes = await collect(req, limit);
          } catch (e) {
            return json(
              res,
              e instanceof Error && e.message === "timeout" ? 408 : 413,
              { error: "请求体读取超时或超出限制" },
            );
          }
          if (pdf) {
            const r = await runPdfJob(bytes);
            return json(res, r.status, r.body);
          }
          let payload: unknown;
          try {
            payload = JSON.parse(bytes.toString("utf8"));
          } catch {
            return json(res, 400, { error: "请求体不是 JSON" });
          }
          const r = await handleApi("POST", pathname, payload);
          return json(res, r.status, r.body);
        }
        if (pdf) return json(res, 405, { error: "这个接口不接受该请求方法" });
        const r = await handleApi(req.method || "GET", pathname, null);
        return json(res, r.status, r.body);
      }
      if (req.method !== "GET" && req.method !== "HEAD")
        return json(res, 405, { error: "静态资源仅接受 GET 或 HEAD" });
      const file = resolve(
        root,
        "." + (pathname === "/" ? "/index.html" : pathname),
      );
      if (!file.startsWith(root + sep))
        return json(res, 404, { error: "文件不存在" });
      const bytes = await readFile(file);
      const mime: Record<string, string> = {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".woff2": "font/woff2",
      };
      res.writeHead(200, {
        "content-type": mime[extname(file)] || "application/octet-stream",
        "cache-control": "no-cache",
        "x-content-type-options": "nosniff",
      });
      res.end(req.method === "HEAD" ? undefined : bytes);
    } catch {
      json(res, 500, { error: "本机服务处理失败，未输出请求内容" });
    }
  });
}
