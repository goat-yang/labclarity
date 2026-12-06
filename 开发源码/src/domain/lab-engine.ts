import { normalizeText } from "./engine";
import { labById, LAB_SCRIPTS } from "./lab-scripts";
import type { ClaimLevel, LabFacts, LabGap, LabMark, LabReview, LabScript, LabStep, ReadoutLevel, RuleHit } from "./lab-types";

const QUESTIONS: Record<RuleHit["id"], { name: string; question: string }> = {
  R1: { name: "对照完整性", question: "有没有阴性对照、空白对照、阳性对照和回补组" },
  R2: { name: "时序合理性", question: "干预是否在检测之前，取样是否盖住机制窗口" },
  R3: { name: "指标与结论", question: "末端读出能不能支撑声称的结论层级" },
  R4: { name: "中间验证", question: "关键跳跃之间有没有直接验证" },
  R5: { name: "方法与对象", question: "检测方法是否适用于这种样本和结论" },
  R6: { name: "可重复性", question: "有没有样本量、生物学重复、随机化和盲法" },
};

export function matchLab(text: string): LabScript | null {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  return (
    LAB_SCRIPTS.find((script) => {
      const keys = [script.planText, ...script.aliases].map(normalizeText);
      return keys.some((key) => key.length > 0 && (normalized === key || normalized.includes(key)));
    }) ?? null
  );
}

export function resolveLab(text: string, explicitId?: string | null): LabScript | null {
  if (explicitId) return labById(explicitId) ?? null;
  return matchLab(text);
}

export function reviewLab(script: LabScript): LabReview {
  const rules = [
    ruleControls(script.facts),
    ruleTiming(script.facts),
    ruleClaim(script.facts),
    ruleEfficiency(script.facts),
    ruleMethod(script.facts),
    ruleRepeat(script.facts),
  ];
  const fatals = rules.filter((rule) => rule.severity === "fatal");
  const risks = rules.filter((rule) => rule.severity === "risk");
  const blocked = fatals.length > 0;
  return {
    script,
    rules,
    fatals,
    risks,
    gaps: gapsFor(script.steps, rules),
    marks: marksFor(script.steps, rules),
    verdict: blocked ? "blocked" : "pass",
    verdictLabel: blocked ? "当前证据不能支撑该结论" : "方案可执行",
    headline: headlineFor(fatals, risks),
    allowsClaim: !blocked,
  };
}

function headlineFor(fatals: RuleHit[], risks: RuleHit[]): string {
  if (fatals.length > 0) {
    const names = fatals.map((rule) => `${rule.id} ${rule.name}`).join("、");
    return `当前证据不能支撑该结论。致命缺陷在${names}。`;
  }
  if (risks.length > 0) {
    return `方案可执行。当前证据可以支撑所写结论，另有 ${risks.length} 条需要补上。`;
  }
  return "方案可执行。六项规则都通过。";
}

function pass(id: RuleHit["id"], finding: string): RuleHit {
  return { id, ...QUESTIONS[id], status: "pass", severity: null, finding, suggestion: null };
}

function hit(id: RuleHit["id"], severity: "fatal" | "risk", finding: string, suggestion: string): RuleHit {
  return { id, ...QUESTIONS[id], status: "hit", severity, finding, suggestion };
}

function ruleControls(facts: LabFacts): RuleHit {
  const missing = [
    facts.controls.negative ? "" : "阴性对照",
    facts.controls.blank ? "" : "空白对照",
    facts.controls.positive ? "" : "阳性对照",
    facts.controls.rescue ? "" : "回补组",
  ].filter(Boolean);
  if (missing.length === 0) return pass("R1", "阴性对照、空白对照、阳性对照和回补组都写了。");
  const fatal = !facts.controls.negative || !facts.controls.rescue;
  return hit(
    "R1",
    fatal ? "fatal" : "risk",
    `缺少${missing.join("、")}。`,
    "在测表型之前补上对照组和回补组：实验组、阴性对照并行，回补组在敲低后重新表达该基因，用来排除脱靶。",
  );
}

function ruleTiming(facts: LabFacts): RuleHit {
  if (!facts.interventionBeforeReadout) {
    return hit("R2", "fatal", "检测排在干预前面，时序接不上。", "把干预放在取样之前，再按机制窗口安排检测时间。");
  }
  if (!facts.coversMechanismWindow) {
    return hit(
      "R2",
      "risk",
      "取样没有盖住机制发生的窗口。转移相关的时间点没有测。",
      "在转移相关时间点取样，不要只留干预后的单一早期时间点。",
    );
  }
  return pass("R2", "干预在检测之前，取样盖住了所写机制的时间窗口。");
}

function ruleClaim(facts: LabFacts): RuleHit {
  const unsupported = facts.claims.filter((claim) => !readoutSupports(facts.readoutLevel, claim));
  if (unsupported.length === 0) return pass("R3", "读出的层级够得着所写结论。");
  const claimText = unsupported.map(claimName).join("、");
  return hit(
    "R3",
    "fatal",
    `末端读出是${readoutName(facts.readoutLevel)}，撑不起${claimText}。`,
    "把读出改成与结论同级的测量。写磷酸化，就测磷酸化蛋白；写转移，就做迁移或转移实验。",
  );
}

function ruleEfficiency(facts: LabFacts): RuleHit {
  if (!facts.efficiencyRequired || facts.efficiencyChecked) {
    return pass("R4", "需要核对敲除效率的地方，方案里写了验证。");
  }
  return hit(
    "R4",
    "fatal",
    "敲除或敲低之后没有验证效率，后面的表型排除不了脱靶。",
    "在测表型之前增加敲除效率验证，核酸和蛋白都测，效率不低于 70% 再往下做。",
  );
}

function ruleMethod(facts: LabFacts): RuleHit {
  if (facts.methodIssue === "inapplicable") {
    return hit("R5", "fatal", "检测方法不适用于这种样本。", "换成能测到目标分子所在位置的方法，再读取结果。");
  }
  if (facts.methodIssue === "proxy") {
    return hit(
      "R5",
      "risk",
      "检测方法停在核酸，没有蛋白水平的测量。",
      "补充蛋白印迹或等效的蛋白检测，直接看磷酸化蛋白，不用 mRNA 代替。",
    );
  }
  return pass("R5", "检测方法对得上样本和要测的对象。");
}

function ruleRepeat(facts: LabFacts): RuleHit {
  const missing = [
    facts.sampleSize ? "" : "样本量",
    facts.biologicalReplicate ? "" : "生物学重复",
    facts.randomization ? "" : "随机化",
    facts.blinding ? "" : "盲法",
  ].filter(Boolean);
  if (missing.length === 0) return pass("R6", "样本量、生物学重复、随机化和盲法都写了。");
  const onlyBlind = missing.length === 1 && missing[0] === "盲法";
  return hit(
    "R6",
    "risk",
    `没有写明${missing.join("、")}。`,
    onlyBlind
      ? "补充盲法：测量和统计由不知道分组的人完成。"
      : `补上${missing.join("、")}，并写进方案。`,
  );
}

function readoutSupports(readout: ReadoutLevel, claim: ClaimLevel): boolean {
  if (claim === "metastasis") return false;
  if (claim === "phospho") return readout === "phospho";
  if (claim === "protein") return readout === "protein" || readout === "phospho";
  if (claim === "phenotype") return readout === "phenotype";
  return true;
}

function readoutName(level: ReadoutLevel): string {
  if (level === "mrna") return "mRNA";
  if (level === "protein") return "蛋白";
  if (level === "phospho") return "磷酸化蛋白";
  return "细胞或动物表型";
}

function claimName(level: ClaimLevel): string {
  if (level === "phospho") return "磷酸化改变";
  if (level === "metastasis") return "促进转移";
  if (level === "protein") return "蛋白变化";
  if (level === "phenotype") return "表型结论";
  return "核酸变化";
}

function gapsFor(steps: LabStep[], rules: RuleHit[]): LabGap[] {
  const gaps: LabGap[] = [];
  const efficiency = rules.find((rule) => rule.id === "R4" && rule.status === "hit");
  if (efficiency) {
    const from = steps.find((step) => step.role === "intervention") ?? steps[0];
    const to = steps.find((step) => step.order > from.order && step.role === "readout") ?? steps[steps.length - 1];
    gaps.push({
      fromOrder: from.order,
      toOrder: to.order,
      fromName: from.name,
      toName: to.name,
      note: "中间没有验证敲除效率。",
    });
  }
  const claim = rules.find((rule) => rule.id === "R3" && rule.status === "hit");
  if (claim) {
    const from = [...steps].reverse().find((step) => step.role === "readout") ?? steps[steps.length - 1];
    gaps.push({
      fromOrder: from.order,
      toOrder: from.order + 1,
      fromName: from.name,
      toName: "声称的结论",
      note: claim.finding,
    });
  }
  return gaps;
}

function marksFor(steps: LabStep[], rules: RuleHit[]): LabMark[] {
  const marks: LabMark[] = [];
  const controls = rules.find((rule) => rule.id === "R1" && rule.severity === "fatal");
  if (controls) {
    const step = steps.find((item) => item.role === "intervention") ?? steps[0];
    marks.push({ stepId: step.id, text: `！！！ ${controls.finding}` });
  }
  const timing = rules.find((rule) => rule.id === "R2" && rule.status === "hit");
  if (timing) {
    const step = [...steps].reverse().find((item) => item.role === "readout") ?? steps[steps.length - 1];
    marks.push({ stepId: step.id, text: timing.finding });
  }
  return marks;
}
