import {
  assignPaper,
  draftReason,
  type LinkState,
  type ReasonCase,
  type ReasonPaper,
} from "../domain/demo-cases";
import {
  auditPlan,
  prefillDetail,
  type AuditFacts,
  type AuditIssue,
} from "../domain/plan-audit";

export interface ModelSettings {
  baseUrl: string;
  apiKey: string;
  name: string;
}

const MODEL_STORAGE = "labclarity-model-v1";

let sessionSettings: ModelSettings = { baseUrl: "", apiKey: "", name: "" };
export function loadModelSettings(): ModelSettings {
  // Deliberately do not import an old persisted secret into this session.
  try {
    localStorage.removeItem(MODEL_STORAGE);
  } catch {
    /* blocked storage */
  }
  return { ...sessionSettings };
}
export function saveModelSettings(value: ModelSettings) {
  sessionSettings = { ...value };
  try {
    localStorage.removeItem(MODEL_STORAGE);
  } catch {
    /* blocked storage */
  }
}
export function clearModelSettings() {
  saveModelSettings({ baseUrl: "", apiKey: "", name: "" });
}

function modelPayload(settings?: ModelSettings) {
  if (!settings) return undefined;
  const model: Record<string, string> = {};
  if (settings.baseUrl.trim()) model.baseUrl = settings.baseUrl.trim();
  if (settings.apiKey.trim()) model.apiKey = settings.apiKey.trim();
  if (settings.name.trim()) model.name = settings.name.trim();
  return Object.keys(model).length > 0 ? model : undefined;
}

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(35000),
  });
  const data: unknown = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

export async function requestPrefill(text: string) {
  const local = () => prefillDetail(text);
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol))
    return local();
  try {
    const result = await post("/api/plan/prefill", { text });
    if (!result.ok || !result.data || typeof result.data !== "object")
      return local();
    const detail = result.data as {
      facts?: AuditFacts;
      quotes?: Record<string, string>;
    };
    if (!detail.facts || !detail.quotes) return local();
    return { facts: detail.facts, quotes: detail.quotes };
  } catch {
    return local();
  }
}

export async function requestAudit(facts: AuditFacts): Promise<AuditIssue[]> {
  const local = () => auditPlan(facts);
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol))
    return local();
  try {
    const result = await post("/api/plan/audit", { facts });
    if (!result.ok || !result.data || typeof result.data !== "object")
      return local();
    const report = result.data as { issues?: AuditIssue[] };
    if (!Array.isArray(report.issues)) return local();
    return report.issues;
  } catch {
    return local();
  }
}

export async function requestDraft(text: string): Promise<ReasonCase | null> {
  const local = () => draftReason(text);
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol))
    return local();
  try {
    const result = await post("/api/reason/draft", { text });
    if (
      !result.ok ||
      !result.data ||
      typeof result.data !== "object" ||
      !("case" in result.data)
    ) {
      return local();
    }
    return (result.data as { case: ReasonCase | null }).case;
  } catch {
    return local();
  }
}

export async function requestPdf(file: File) {
  if (file.size > 8_000_000)
    return { ok: false as const, error: "PDF 超过 8 MB，请缩小文件后重试" };
  if (!file.name.toLowerCase().endsWith(".pdf"))
    return { ok: false as const, error: "请选择 PDF 文件" };
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol))
    return { ok: false as const, error: "上传 PDF 需要通过本地服务打开。" };
  try {
    const response = await fetch("/api/plan/pdf", {
      method: "POST",
      headers: { "content-type": "application/pdf" },
      body: file,
      signal: AbortSignal.timeout(35000),
    });
    const data = (await response.json().catch(() => null)) as {
      text?: string;
      pages?: number;
      truncated?: boolean;
      error?: string;
    } | null;
    if (!response.ok || !data?.text)
      return { ok: false as const, error: data?.error || "PDF 没有提取到文字" };
    return {
      ok: true as const,
      text: data.text,
      pages: typeof data.pages === "number" ? data.pages : undefined,
      truncated: Boolean(data.truncated),
    };
  } catch {
    return { ok: false as const, error: "PDF 提取超时或未连上本机服务，请重试" };
  }
}

export async function requestModelCheck(settings: ModelSettings) {
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol))
    return { ok: false as const, error: "检查连接需要通过本地服务打开。" };
  try {
    const result = await post("/api/model/check", {
      model: modelPayload(settings),
    });
    const data = result.data as {
      ok?: boolean;
      model?: string;
      error?: string;
    } | null;
    if (!result.ok || !data?.ok)
      return { ok: false as const, error: data?.error || "模型接口没有连上。" };
    return {
      ok: true as const,
      model: typeof data.model === "string" ? data.model : "",
    };
  } catch {
    return { ok: false as const, error: "检查连接超时或未连上本机服务，请重试。" };
  }
}

export async function requestPlanModel(text: string, settings?: ModelSettings) {
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol))
    return { ok: false as const, error: "模型读取需要通过本地服务打开。" };
  try {
    const result = await post("/api/plan/read", {
      text,
      model: modelPayload(settings),
    });
    const data = result.data as {
      facts?: AuditFacts;
      quotes?: Record<string, string>;
      note?: string;
      error?: string;
    } | null;
    if (result.status === 503)
      return { ok: false as const, error: data?.error || "还没有配置模型" };
    if (data?.facts && data.quotes) {
      return {
        ok: result.ok,
        facts: data.facts,
        quotes: data.quotes,
        note: data.note || data.error || "",
      };
    }
    return { ok: false as const, error: data?.error || "模型没有返回可用结果" };
  } catch {
    return { ok: false as const, error: "模型读取超时或未连上本机服务，请重试" };
  }
}

export async function requestReasonModel(
  text: string,
  settings?: ModelSettings,
) {
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol)) {
    return {
      ok: false as const,
      error: "模型拆句需要通过本地服务打开。",
      case: null,
    };
  }
  try {
    const result = await post("/api/reason/read", {
      text,
      model: modelPayload(settings),
    });
    const data = result.data as {
      case?: ReasonCase | null;
      note?: string;
      error?: string;
      source?: string;
    } | null;
    if (result.status === 503)
      return {
        ok: false as const,
        error: data?.error || "还没有配置模型",
        case: null,
        source: "",
      };
    if (!data || !("case" in data))
      return {
        ok: false as const,
        error: "模型没有返回可用结果",
        case: null,
        source: "",
      };
    return {
      ok: true as const,
      case: data.case ?? null,
      note: data.note || "",
      source: data.source || "",
    };
  } catch {
    return {
      ok: false as const,
      error: "模型拆句超时或未连上本机服务，请重试",
      case: null,
    };
  }
}

export async function requestAssign(
  item: ReasonCase,
  edge: number,
  paper: ReasonPaper,
  kind: LinkState,
): Promise<ReasonCase> {
  const local = () => assignPaper(item, edge, paper, kind);
  if (typeof location !== "undefined" && !/^https?:$/.test(location.protocol))
    return local();
  try {
    const result = await post("/api/reason/assign", {
      item,
      edge,
      source: paper.source,
      title: paper.title,
      kind,
    });
    if (result.status === 400) return item;
    if (!result.ok || !result.data || typeof result.data !== "object")
      return local();
    const next = (result.data as { case?: ReasonCase }).case;
    return next ?? item;
  } catch {
    return local();
  }
}
