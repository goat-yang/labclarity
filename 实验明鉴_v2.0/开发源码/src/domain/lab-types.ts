export type StepRole = "intervention" | "control" | "readout" | "analysis";

export type ReadoutLevel = "mrna" | "protein" | "phospho" | "phenotype";

export type ClaimLevel = "mrna" | "protein" | "phospho" | "phenotype" | "metastasis";

export interface LabStep {
  id: string;
  order: number;
  name: string;
  action: string;
  subject: string;
  readout: string;
  expected: string;
  role: StepRole;
}

export interface LabFacts {
  controls: {
    negative: boolean;
    blank: boolean;
    positive: boolean;
    rescue: boolean;
  };
  interventionBeforeReadout: boolean;
  coversMechanismWindow: boolean;
  readoutLevel: ReadoutLevel;
  claims: ClaimLevel[];
  efficiencyRequired: boolean;
  efficiencyChecked: boolean;
  /** proxy：用更低层级的测量代替结论；inapplicable：方法对不上样本。 */
  methodIssue: null | "proxy" | "inapplicable";
  sampleSize: boolean;
  biologicalReplicate: boolean;
  randomization: boolean;
  blinding: boolean;
}

export interface LabScript {
  id: string;
  title: string;
  kicker: string;
  planText: string;
  aliases: string[];
  steps: LabStep[];
  facts: LabFacts;
}

export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6";

export interface RuleHit {
  id: RuleId;
  name: string;
  question: string;
  status: "pass" | "hit";
  severity: "fatal" | "risk" | null;
  finding: string;
  suggestion: string | null;
}

export interface LabGap {
  fromOrder: number;
  toOrder: number;
  fromName: string;
  toName: string;
  note: string;
}

export interface LabMark {
  stepId: string;
  text: string;
}

export interface LabReview {
  script: LabScript;
  rules: RuleHit[];
  fatals: RuleHit[];
  risks: RuleHit[];
  gaps: LabGap[];
  marks: LabMark[];
  verdict: "pass" | "blocked";
  verdictLabel: "方案可执行" | "当前证据不能支撑该结论";
  headline: string;
  allowsClaim: boolean;
}
