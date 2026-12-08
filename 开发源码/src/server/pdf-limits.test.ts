import { it, expect, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({
  open: vi.fn(),
  text: vi.fn(),
  destroy: vi.fn(),
}));
vi.mock("unpdf", () => ({ getDocumentProxy: m.open, extractText: m.text }));
import { extractPdf } from "./pdf-text";
beforeEach(() => {
  vi.clearAllMocks();
  m.open.mockResolvedValue({
    numPages: 1,
    loadingTask: { destroy: m.destroy },
  });
  m.text.mockResolvedValue({
    text: ["a valid protocol with two groups"],
    totalPages: 1,
  });
});
it("超页数先拒绝，不抽取所有页面，并释放文档", async () => {
  m.open.mockResolvedValue({
    numPages: 41,
    loadingTask: { destroy: m.destroy },
  });
  expect((await extractPdf(new TextEncoder().encode("%PDF-test"))).status).toBe(
    413,
  );
  expect(m.text).not.toHaveBeenCalled();
  expect(m.destroy).toHaveBeenCalledTimes(1);
});
it("超8MB不进入解析器", async () => {
  expect((await extractPdf(new Uint8Array(8_000_001))).status).toBe(413);
  expect(m.open).not.toHaveBeenCalled();
});
it("保留页码并明确截断，成功后也释放资源", async () => {
  m.open.mockResolvedValue({
    numPages: 2,
    loadingTask: { destroy: m.destroy },
  });
  m.text.mockResolvedValue({
    text: ["a".repeat(13000), "tail text"],
    totalPages: 2,
  });
  const r = await extractPdf(new TextEncoder().encode("%PDF-test"));
  expect(r.body.text).toHaveLength(12000);
  expect(r.body.text).toMatch(/^\[第 1 页\]/);
  expect(r.body.truncated).toBe(true);
  expect(m.destroy).toHaveBeenCalledOnce();
});
it("空文字页的页码不能冒充有效文字", async () => {
  m.text.mockResolvedValue({ text: ["", ""], totalPages: 2 });
  expect((await extractPdf(new TextEncoder().encode("%PDF-test"))).status).toBe(
    422,
  );
});
it("抽取失败仍清理资源", async () => {
  m.text.mockRejectedValue(new Error("parser failed"));
  expect((await extractPdf(new TextEncoder().encode("%PDF-test"))).status).toBe(
    422,
  );
  expect(m.destroy).toHaveBeenCalledOnce();
});
