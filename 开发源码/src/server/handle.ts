import {
  ASSIGN_NOTE,
  assignPaper,
  blankCustom,
  draftReason,
  matchReason,
  paperCatalog,
  type LinkState,
  type ReasonCase,
  type ReasonPaper,
} from "../domain/demo-cases";
import {
  alternatives,
  auditPlan,
  confirmedSummary,
  EMPTY_FACTS,
  prefillDetail,
  type AuditFacts,
  type AnimalSex,
  type Answer,
  type Allocation,
} from "../domain/plan-audit";
import { completeJson, modelStatus, probeModel, ModelUnavailable, type ModelCredentials } from "./model";
import { readPlanText, readReasonText } from "./model-read";
import { extractPdf } from "./pdf-text";

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

const ANSWERS = ["yes", "no", "unknown"] as const;
const SCOPES = ["animal", "cell", "other"] as const;
const ALLOCATIONS = ["unknown", "equal", "unequal"] as const;
const SEXES = ["unknown", "male", "female", "both"] as const;
const LEVELS = ["unknown", "mrna", "protein", "phospho", "phenotype", "metastasis"] as const;
const KINDS = ["direct", "indirect", "missing"] as const;

function fail(status: number, error: string): ApiResult {
  return { status, body: { error } };
}

function textOf(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.length > max) return null;
  return text;
}

function countText(value: unknown) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  return /^\d{1,6}$/.test(text) && Number(text) > 0 ? String(Number(text)) : "";
}

function noteText(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 200);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && allowed.includes(value as T) ? (value as T) : fallback;
}

function readFacts(value: unknown): AuditFacts | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    ...EMPTY_FACTS,
    scope: oneOf(raw.scope, SCOPES, "other"),
    groups: countText(raw.groups),
    total: countText(raw.total),
    perGroup: countText(raw.perGroup),
    allocation: oneOf<Allocation>(raw.allocation, ALLOCATIONS, "unknown"),
    groupCounts: noteText(raw.groupCounts),
    sex: oneOf<AnimalSex>(raw.sex, SEXES, "unknown"),
    age: noteText(raw.age),
    unit: noteText(raw.unit),
    primary: noteText(raw.primary),
    basis: noteText(raw.basis),
    repeats: countText(raw.repeats),
    control: oneOf<Answer>(raw.control, ANSWERS, "unknown"),
    timing: oneOf<Answer>(raw.timing, ANSWERS, "unknown"),
    genetic: oneOf<Answer>(raw.genetic, ANSWERS, "unknown"),
    efficiency: oneOf<Answer>(raw.efficiency, ANSWERS, "unknown"),
    random: oneOf<Answer>(raw.random, ANSWERS, "unknown"),
    blind: oneOf<Answer>(raw.blind, ANSWERS, "unknown"),
    readout: oneOf(raw.readout, LEVELS, "unknown"),
    claim: oneOf(raw.claim, LEVELS, "unknown"),
  };
}

function planText(body: unknown): string | ApiResult {
  if (!body || typeof body !== "object") return fail(400, "只接受 JSON 对象");
  const text = (body as { text?: unknown }).text;
  if (typeof text !== "string") return fail(400, "方案原文需要是一段文字");
  if (text.length > 12000) return fail(400, "方案原文过长");
  if (text.trim().length < 10) return fail(400, "方案原文至少 10 个字");
  return text;
}

function reasonText(body: unknown): string | ApiResult {
  if (!body || typeof body !== "object") return fail(400, "只接受 JSON 对象");
  const text = (body as { text?: unknown }).text;
  if (typeof text !== "string") return fail(400, "假设需要是一段文字");
  if (text.length > 12000) return fail(400, "假设过长");
  return text;
}

function knownPaper(source: unknown, title: unknown): ReasonPaper | null {
  if (typeof source !== "string" || typeof title !== "string") return null;
  return paperCatalog().find((item) => item.source === source && item.title === title) ?? null;
}

function storedKind(paper: ReasonPaper, known: ReasonPaper): LinkState | null {
  const extra = paper.summary.startsWith(known.summary) ? paper.summary.slice(known.summary.length) : null;
  if (extra === null || (extra !== "" && extra !== ASSIGN_NOTE)) return null;
  if (paper.experimentType === "observational" && paper.supports !== false && paper.conclusion.length > 0) {
    return "indirect";
  }
  if (paper.supports === false && paper.conclusion.length === 0) return "missing";
  if (paper.experimentType === "interventional" && paper.supports !== false && paper.conclusion.length > 0) {
    return "direct";
  }
  return null;
}

function replayCustom(value: unknown): ReasonCase | ApiResult {
  if (!value || typeof value !== "object") return fail(400, "假设无法读取");
  const raw = value as Record<string, unknown>;
  if (raw.id !== "custom") return fail(400, "预设剧本的证据类型不能从接口改写");
  const input = textOf(raw.input, 12000);
  const boundary = textOf(raw.boundary, 80);
  if (!input || !boundary) return fail(400, "自定义假设缺少原文或适用边界");
  if (!Array.isArray(raw.nodes) || raw.nodes.length < 2 || raw.nodes.length > 8) {
    return fail(400, "自定义假设的环节数量不对");
  }
  const nodes = raw.nodes.filter(
    (node): node is string => typeof node === "string" && node.trim().length >= 2 && node.trim().length <= 40,
  );
  if (nodes.length !== raw.nodes.length) return fail(400, "自定义假设的环节无法读取");
  if (raw.directRing !== undefined) return fail(400, "自定义假设不能自带直接试验");
  if (!Array.isArray(raw.edges) || raw.edges.length !== nodes.length - 1) {
    return fail(400, "自定义假设的边数与环节对不上");
  }
  let current = blankCustom(input, nodes.map((node) => node.trim()), boundary);
  for (let index = 0; index < raw.edges.length; index += 1) {
    const papers = raw.edges[index];
    if (!Array.isArray(papers) || papers.length > 8) return fail(400, "某一环上的论文数量无法接受");
    for (const entry of papers) {
      if (!entry || typeof entry !== "object") return fail(400, "某一环上的论文无法读取");
      const item = entry as Record<string, unknown>;
      const known = knownPaper(item.source, item.title);
      if (!known) return fail(400, "只能指定目录里已有的论文");
      if (item.experimentType !== "interventional" && item.experimentType !== "observational") {
        return fail(400, "论文的实验类型无法读取");
      }
      if (item.supports !== undefined && typeof item.supports !== "boolean") {
        return fail(400, "论文的支持标记无法读取");
      }
      if (typeof item.summary !== "string" || typeof item.conclusion !== "string") {
        return fail(400, "论文摘要无法读取");
      }
      const kind = storedKind(
        {
          source: known.source,
          title: known.title,
          experimentType: item.experimentType,
          summary: item.summary,
          conclusion: item.conclusion,
          supports: typeof item.supports === "boolean" ? item.supports : undefined,
        },
        known,
      );
      if (!kind) return fail(400, "已指定的证据类型无法复核");
      current = assignPaper(current, index, known, kind);
    }
  }
  return current;
}

function prefill(body: unknown): ApiResult {
  const text = planText(body);
  if (typeof text !== "string") return text;
  const detail = prefillDetail(text);
  return { status: 200, body: { facts: detail.facts, quotes: detail.quotes } };
}

function audit(body: unknown): ApiResult {
  if (!body || typeof body !== "object") return fail(400, "只接受 JSON 对象");
  const facts = readFacts((body as { facts?: unknown }).facts);
  if (!facts) return fail(400, "核对信息无法读取");
  return {
    status: 200,
    body: {
      issues: auditPlan(facts),
      alternatives: alternatives(facts),
      summary: confirmedSummary(facts),
    },
  };
}

function draft(body: unknown): ApiResult {
  const text = reasonText(body);
  if (typeof text !== "string") return text;
  const preset = matchReason(text);
  if (preset) return { status: 200, body: { case: preset, source: "preset" } };
  const custom = draftReason(text);
  return { status: 200, body: { case: custom, source: custom ? "custom" : "none" } };
}

function assign(body: unknown): ApiResult {
  if (!body || typeof body !== "object") return fail(400, "只接受 JSON 对象");
  const raw = body as { item?: unknown; edge?: unknown; source?: unknown; title?: unknown; kind?: unknown };
  const current = replayCustom(raw.item);
  if ("status" in current) return current;
  if (typeof raw.edge !== "number" || !Number.isInteger(raw.edge) || raw.edge < 0 || raw.edge >= current.edges.length) {
    return fail(400, "这一环不存在");
  }
  if (!KINDS.includes(raw.kind as LinkState)) return fail(400, "证据类型无法识别");
  const paper = knownPaper(raw.source, raw.title);
  if (!paper) return fail(400, "只能指定目录里已有的论文");
  return {
    status: 200,
    body: { case: assignPaper(current, raw.edge, paper, raw.kind as LinkState) },
  };
}

function credentialsFrom(body: unknown): ModelCredentials | undefined {
  if (!body || typeof body !== "object") return undefined;
  const model = (body as { model?: unknown }).model;
  if (!model || typeof model !== "object") return undefined;
  const raw = model as Record<string, unknown>;
  return {
    baseUrl: typeof raw.baseUrl === "string" ? raw.baseUrl : undefined,
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey : undefined,
    name: typeof raw.name === "string" ? raw.name : undefined,
  };
}

async function modelCheck(body: unknown): Promise<ApiResult> {
  try {
    const result = await probeModel(credentialsFrom(body));
    return { status: 200, body: result };
  } catch (error) {
    if (error instanceof ModelUnavailable) return fail(error.status, error.message);
    return fail(502, "模型接口没有连上。");
  }
}

async function planRead(body: unknown): Promise<ApiResult> {
  const text = planText(body);
  if (typeof text !== "string") return text;
  const credentials = credentialsFrom(body);
  return readPlanText(text, (system, user) => completeJson(system, user, credentials));
}

async function reasonRead(body: unknown): Promise<ApiResult> {
  const text = reasonText(body);
  if (typeof text !== "string") return text;
  if (text.trim().length < 8) return fail(400, "这句话太短，拆不出环节");
  const credentials = credentialsFrom(body);
  return readReasonText(text, (system, user) => completeJson(system, user, credentials));
}

const routes: Record<string, (body: unknown) => ApiResult | Promise<ApiResult>> = {
  "/api/plan/prefill": prefill,
  "/api/plan/audit": audit,
  "/api/plan/read": planRead,
  "/api/reason/draft": draft,
  "/api/reason/read": reasonRead,
  "/api/reason/assign": assign,
  "/api/model/check": modelCheck,
};

export async function handlePdf(bytes: Uint8Array): Promise<ApiResult> {
  return extractPdf(bytes);
}

export async function handleApi(method: string, path: string, body: unknown): Promise<ApiResult> {
  const route = path.split("?")[0];
  if (route === "/api/health") {
    if (method !== "GET") return fail(405, "这个接口不接受该请求方法");
    return {
      status: 200,
      body: {
        ok: true,
        name: "实验明鉴",
        rules: ["plan-prefill", "plan-audit", "plan-pdf", "plan-read", "reason-draft", "reason-read", "reason-assign", "model-check"],
        retrieval: false,
        pdf: true,
        model: modelStatus().configured,
      },
    };
  }
  const handler = routes[route];
  if (!handler) return fail(404, "没有这个接口");
  if (method !== "POST") return fail(405, "这个接口不接受该请求方法");
  return handler(body);
}
