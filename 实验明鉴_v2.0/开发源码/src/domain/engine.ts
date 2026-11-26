import { scriptById, SCRIPTS } from "./scripts";
import type { AnalyzedEdge, Analysis, ChainNode, DemoScript, DerivationStep, Evidence } from "./types";

const PUNCTUATION = /[\s，。,.、；;：:！!？?\-—~～"'“”‘’「」『』（）()]/g;

export function normalizeText(value: string): string {
  return value.replace(PUNCTUATION, "").toLowerCase();
}

export function matchScript(text: string): DemoScript | null {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  const found = SCRIPTS.find((script) => {
    const keys = [script.hypothesis, ...script.aliases].map(normalizeText);
    return keys.some((key) => key.length > 0 && (normalized === key || normalized.includes(key)));
  });
  return found ?? null;
}

export function resolveScript(text: string, explicitId?: string | null): DemoScript | null {
  if (explicitId) return scriptById(explicitId) ?? null;
  return matchScript(text);
}

export function evaluateScript(script: DemoScript): Analysis {
  const nodes = [script.intervention, script.mediator, script.phenotype];
  const edges = script.edges.map((edge) => analyzeEdge(edge, nodes, script.evidences));
  const breakEdge = edges.find((edge) => edge.status === "broken") ?? null;
  const verdict = breakEdge ? "incomplete" : "complete";
  const suggestion = breakEdge ? suggestionFor(breakEdge) : null;
  const steps = edges.map((edge) => stepFor(edge, suggestion));
  const caveat =
    script.confounders.length > 0
      ? "主链可以接上，但假设没写的因素还挂在旁边。不能把这条链看成没有保留条件。"
      : null;
  return {
    script,
    edges,
    steps,
    verdict,
    verdictLabel: verdict === "complete" ? "链路完整" : "链路不完整",
    breakEdge,
    suggestion,
    caveat,
    report: reportFor(verdict, breakEdge, caveat),
  };
}

function analyzeEdge(
  edge: DemoScript["edges"][number],
  nodes: ChainNode[],
  evidences: Evidence[],
): AnalyzedEdge {
  const related = evidences.filter((item) => item.from === edge.from && item.to === edge.to);
  const supported = related.some(licenses);
  return {
    ...edge,
    fromName: nameOf(nodes, edge.from),
    toName: nameOf(nodes, edge.to),
    status: supported ? "supported" : "broken",
    evidences: related,
  };
}

function nameOf(nodes: ChainNode[], id: string): string {
  return nodes.find((node) => node.id === id)?.name ?? id;
}

function licenses(item: Evidence): boolean {
  return item.experimentType === "interventional" && item.supports !== false && item.conclusion.length > 0;
}

function stepFor(edge: AnalyzedEdge, suggestion: string | null): DerivationStep {
  const supporting = edge.evidences.filter(licenses);
  if (edge.status === "broken") {
    const blocking =
      edge.evidences.find((item) => item.supports === false) ??
      edge.evidences.find((item) => item.experimentType === "observational");
    const aside = blocking
      ? `查到的是${blocking.source}。${blocking.summary}`
      : "演示论文里没有能接上这一步的干预实验。";
    return {
      ring: edge.ring,
      edgeId: edge.id,
      fromName: edge.fromName,
      toName: edge.toName,
      status: "broken",
      papers: edge.evidences,
      headline: "！！！ 这一步接不上",
      detail: `！！！ 从「${edge.fromName}」推不到「${edge.toName}」。${aside}${suggestion ?? ""}`,
    };
  }
  const paper = supporting[0];
  return {
    ring: edge.ring,
    edgeId: edge.id,
    fromName: edge.fromName,
    toName: edge.toName,
    status: "supported",
    papers: supporting,
    headline: `本步可得出：${paper?.conclusion ?? ""}`,
    detail: paper
      ? `${paper.source}。${paper.summary}`
      : "",
  };
}

export function suggestionFor(edge: AnalyzedEdge): string {
  return `缺的是「${edge.fromName}」和「${edge.toName}」之间的直接验证。建议在${edge.systemHint}里干预前者，并直接测量后者。不要用前后两段间接证据把这一环补上。`;
}

function reportFor(
  verdict: Analysis["verdict"],
  breakEdge: AnalyzedEdge | null,
  caveat: string | null,
): string {
  if (verdict === "incomplete" && breakEdge) {
    const denied = breakEdge.evidences.some((item) => item.supports === false);
    const reason = denied ? "查到的直接试验不能把这一步接上。" : "这一环没有能接上的干预性证据。";
    return `链路不完整。断在第 ${breakEdge.ring} 环：「${breakEdge.fromName}」到「${breakEdge.toName}」。${reason}`;
  }
  const base = "链路完整。干预、中介、表型三环都有干预性证据，路径可以闭合。";
  return caveat ? `${base}${caveat}` : base;
}

export function edgeById(analysis: Analysis, id: string): AnalyzedEdge | undefined {
  return analysis.edges.find((edge) => edge.id === id);
}
