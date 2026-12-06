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

export function loadModelSettings(): ModelSettings {
  const empty = { baseUrl: "", apiKey: "", name: "" };
  if (typeof localStorage === "undefined") return empty;
  try {
    const saved = JSON.parse(localStorage.getItem(MODEL_STORAGE) || "") as Partial<ModelSettings>;
    return {
      baseUrl: typeof saved.baseUrl === "string" ? saved.baseUrl : "",
      apiKey: typeof saved.apiKey === "string" ? saved.apiKey : "",
      name: typeof saved.name === "string" ? saved.name : "",
    };
  } catch {
    return empty;
  }
}

export function saveModelSettings(value: ModelSettings) {
  localStorage.setItem(MODEL_STORAGE, JSON.stringify(value));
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
  });
  const data: unknown = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

export async function requestPrefill(text: string) {
  const local = () => prefillDetail(text);
  if (!import.meta.env.DEV) return local();
  try {
    const result = await post("/api/plan/prefill", { text });
    if (!result.ok || !result.data || typeof result.data !== "object") return local();
    const detail = result.data as { facts?: AuditFacts; quotes?: Record<string, string> };
    if (!detail.facts || !detail.quotes) return local();
    return { facts: detail.facts, quotes: detail.quotes };
  } catch {
    return local();
  }
}

export async function requestAudit(facts: AuditFacts): Promise<AuditIssue[]> {
  const local = () => auditPlan(facts);
  if (!import.meta.env.DEV) return local();
  try {
    const result = await post("/api/plan/audit", { facts });
    if (!result.ok || !result.data || typeof result.data !== "object") return local();
    const report = result.data as { issues?: AuditIssue[] };
    if (!Array.isArray(report.issues)) return local();
    return report.issues;
  } catch {
    return local();
  }
}

export async function requestDraft(text: string): Promise<ReasonCase | null> {
  const local = () => draftReason(text);
  if (!import.meta.env.DEV) return local();
  try {
    const result = await post("/api/reason/draft", { text });
    if (!result.ok || !result.data || typeof result.data !== "object" || !("case" in result.data)) {
      return local();
    }
    return (result.data as { case: ReasonCase | null }).case;
  } catch {
    return local();
  }
}

export async function requestPdf(file: File) {
  if (!import.meta.env.DEV) return { ok: false as const, error: "上传 PDF 需要在开发服务里打开。" };
  try {
    const response = await fetch("/api/plan/pdf", {
      method: "POST",
      headers: { "content-type": "application/pdf" },
      body: file,
    });
    const data = (await response.json().catch(() => null)) as { text?: string; truncated?: boolean; error?: string } | null;
    if (!response.ok || !data?.text) return { ok: false as const, error: data?.error || "PDF 没有提取到文字" };
    return { ok: true as const, text: data.text, truncated: Boolean(data.truncated) };
  } catch {
    return { ok: false as const, error: "PDF 提取没有连上开发服务" };
  }
}

export async function requestModelCheck(settings: ModelSettings) {
  if (!import.meta.env.DEV) return { ok: false as const, error: "检查连接需要在开发服务里打开。" };
  try {
    const result = await post("/api/model/check", { model: modelPayload(settings) });
    const data = result.data as { ok?: boolean; model?: string; error?: string } | null;
    if (!result.ok || !data?.ok) return { ok: false as const, error: data?.error || "模型接口没有连上。" };
    return { ok: true as const, model: typeof data.model === "string" ? data.model : "" };
  } catch {
    return { ok: false as const, error: "检查连接没有连上开发服务。" };
  }
}

export async function requestPlanModel(text: string, settings?: ModelSettings) {
  if (!import.meta.env.DEV) return { ok: false as const, error: "模型读取需要在开发服务里打开。" };
  try {
    const result = await post("/api/plan/read", { text, model: modelPayload(settings) });
    const data = result.data as { facts?: AuditFacts; quotes?: Record<string, string>; note?: string; error?: string } | null;
    if (result.status === 503) return { ok: false as const, error: data?.error || "还没有配置模型" };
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
    return { ok: false as const, error: "模型读取没有连上开发服务" };
  }
}

export async function requestReasonModel(text: string, settings?: ModelSettings) {
  if (!import.meta.env.DEV) {
    return { ok: false as const, error: "模型拆句需要在开发服务里打开。", case: null };
  }
  try {
    const result = await post("/api/reason/read", { text, model: modelPayload(settings) });
    const data = result.data as { case?: ReasonCase | null; note?: string; error?: string; source?: string } | null;
    if (result.status === 503) return { ok: false as const, error: data?.error || "还没有配置模型", case: null, source: "" };
    if (!data || !("case" in data)) return { ok: false as const, error: "模型没有返回可用结果", case: null, source: "" };
    return { ok: true as const, case: data.case ?? null, note: data.note || "", source: data.source || "" };
  } catch {
    return { ok: false as const, error: "模型拆句没有连上开发服务", case: null };
  }
}

export async function requestAssign(
  item: ReasonCase,
  edge: number,
  paper: ReasonPaper,
  kind: LinkState,
): Promise<ReasonCase> {
  const local = () => assignPaper(item, edge, paper, kind);
  if (!import.meta.env.DEV) return local();
  try {
    const result = await post("/api/reason/assign", {
      item,
      edge,
      source: paper.source,
      title: paper.title,
      kind,
    });
    if (result.status === 400) return item;
    if (!result.ok || !result.data || typeof result.data !== "object") return local();
    const next = (result.data as { case?: ReasonCase }).case;
    return next ?? item;
  } catch {
    return local();
  }
}
