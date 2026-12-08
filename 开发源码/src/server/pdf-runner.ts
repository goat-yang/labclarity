import { Worker } from "node:worker_threads";

type PdfResult = { status: number; body: Record<string, unknown> };
let active = 0;

export async function runPdfJob(
  bytes: Uint8Array,
  timeoutMs = 10000,
): Promise<PdfResult> {
  if (active >= 2)
    return { status: 429, body: { error: "PDF 服务繁忙，请等待当前文件处理完成后重试" } };
  active++;
  try {
    return await new Promise<PdfResult>((resolve) => {
      let worker: Worker | undefined;
      let settled = false;
      const timer = setTimeout(() => finish({
        status: 504,
        body: { error: "PDF 解析超时，未采用任何部分结果，请拆分文件后重试" },
      }), timeoutMs);
      function finish(result: PdfResult) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        // Retain the concurrency slot until the underlying thread has exited.
        Promise.resolve(worker?.terminate()).catch(() => undefined).then(() => resolve(result));
      }
      try {
        const copy = Uint8Array.from(bytes);
        worker = new Worker(new URL("./pdf-worker.mjs", import.meta.url), {
          workerData: copy,
          transferList: [copy.buffer],
          resourceLimits: { maxOldGenerationSizeMb: 256, stackSizeMb: 8 },
        });
        worker.once("message", (data) => {
          if (!data || !Number.isInteger(data.status) || !data.body || typeof data.body !== "object")
            return finish({ status: 502, body: { error: "PDF 处理没有返回可用结果" } });
          finish(data);
        });
        worker.once("error", () => finish({ status: 422, body: { error: "PDF 解析失败或超过资源限制" } }));
        worker.once("exit", () => {
          if (!settled) finish({ status: 422, body: { error: "PDF 解析任务未完成" } });
        });
      } catch {
        finish({ status: 500, body: { error: "无法启动 PDF 解析任务" } });
      }
    });
  } finally {
    active--;
  }
}
