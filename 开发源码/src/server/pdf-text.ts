import { extractText } from "unpdf";

interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

const TEXT_LIMIT = 12000;

export async function extractPdf(bytes: Uint8Array): Promise<ApiResult> {
  if (bytes.byteLength < 5) return { status: 400, body: { error: "这不是 PDF 文件" } };
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  if (header !== "%PDF-") return { status: 400, body: { error: "这不是 PDF 文件" } };
  try {
    const extracted = await extractText(bytes, { mergePages: true });
    const pages = extracted.totalPages;
    const full = extracted.text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").trim();
    if (full.length < 10) {
      return {
        status: 422,
        body: { error: "这份 PDF 没有提取到可复制的文字。扫描件需要文字层，当前不做图像识别。" },
      };
    }
    const truncated = full.length > TEXT_LIMIT || pages > 40;
    return {
      status: 200,
      body: {
        text: full.slice(0, TEXT_LIMIT),
        pages,
        truncated,
      },
    };
  } catch {
    return { status: 422, body: { error: "这份 PDF 没能抽出文字。" } };
  }
}
