import { extractText, getDocumentProxy } from "unpdf";
interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}
export const PDF_BYTE_LIMIT = 8_000_000,
  PDF_PAGE_LIMIT = 40,
  PDF_TEXT_LIMIT = 12000;
export async function extractPdf(bytes: Uint8Array): Promise<ApiResult> {
  if (bytes.byteLength > PDF_BYTE_LIMIT)
    return { status: 413, body: { error: "PDF 超过 8 MB" } };
  if (
    bytes.byteLength < 5 ||
    new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-"
  )
    return { status: 400, body: { error: "这不是 PDF 文件" } };
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | undefined;
  try {
    pdf = await getDocumentProxy(new Uint8Array(bytes), {
      maxImageSize: 16_777_216,
      useSystemFonts: false,
      useWorkerFetch: false,
    });
    if (pdf.numPages > PDF_PAGE_LIMIT)
      return {
        status: 413,
        body: {
          error: "PDF 超过 40 页，请只保留实验方案相关页面后重试。",
          pages: pdf.numPages,
        },
      };
    const extracted = await extractText(pdf, { mergePages: false });
    const pages = extracted.text as string[];
    const full = pages
      .map(
        (text, i) => `[第 ${i + 1} 页]\n${text.replace(/\u0000/g, "").trim()}`,
      )
      .join("\n\n");
    const meaningful = pages.join("").replace(/\s/g, "");
    if (meaningful.length < 10)
      return {
        status: 422,
        body: {
          error:
            "PDF 没有足够文字层，当前不支持扫描件 OCR。请粘贴文字或使用带文字层的文件。",
        },
      };
    return {
      status: 200,
      body: {
        text: full.slice(0, PDF_TEXT_LIMIT),
        pages: pdf.numPages,
        truncated: full.length > PDF_TEXT_LIMIT,
        characters: full.length,
        source: "pdf-text-layer",
      },
    };
  } catch {
    return {
      status: 422,
      body: {
        error:
          "PDF 无法读取，可能已损坏或受密码保护；请使用可复制文字的有效 PDF。",
      },
    };
  } finally {
    try {
      await pdf?.loadingTask.destroy();
    } catch {
      /* cleanup must not replace extraction result */
    }
  }
}
