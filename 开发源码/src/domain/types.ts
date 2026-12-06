export type NodeRole = "intervention" | "mediator" | "phenotype";

export type ExperimentType = "interventional" | "observational";

export interface ChainNode {
  id: string;
  role: NodeRole;
  name: string;
}

export interface Confounder {
  id: string;
  name: string;
  note: string;
  citation: string;
  title: string;
}

export interface Evidence {
  id: string;
  from: string;
  to: string;
  source: string;
  title: string;
  experimentType: ExperimentType;
  system: string;
  summary: string;
  /** 这一步允许写出的结论。不能接上的材料留空。 */
  conclusion: string;
  /** 阴性或观察性材料显式标成 false，避免被当成已经接上。 */
  supports?: boolean;
}

export interface ScriptEdge {
  id: string;
  from: string;
  to: string;
  /** 第几环。1 干预→中介，2 中介→表型，3 干预→表型的直接验证。 */
  ring: 1 | 2 | 3;
  systemHint: string;
}

export interface DemoScript {
  id: string;
  title: string;
  kicker: string;
  hypothesis: string;
  aliases: string[];
  intervention: ChainNode;
  mediator: ChainNode;
  phenotype: ChainNode;
  confounders: Confounder[];
  edges: ScriptEdge[];
  evidences: Evidence[];
}

export type EdgeStatus = "supported" | "indirect" | "broken";

export interface AnalyzedEdge extends ScriptEdge {
  fromName: string;
  toName: string;
  status: EdgeStatus;
  evidences: Evidence[];
}

export interface DerivationStep {
  ring: 1 | 2 | 3;
  edgeId: string;
  fromName: string;
  toName: string;
  status: EdgeStatus;
  papers: Evidence[];
  headline: string;
  detail: string;
}

export interface Analysis {
  script: DemoScript;
  edges: AnalyzedEdge[];
  steps: DerivationStep[];
  verdict: "complete" | "incomplete";
  verdictLabel: "链路完整" | "链路不完整";
  breakEdge: AnalyzedEdge | null;
  suggestion: string | null;
  caveat: string | null;
  report: string;
}
