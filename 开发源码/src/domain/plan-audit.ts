export type Answer = "yes" | "no" | "unknown";
export type Allocation = "unknown" | "equal" | "unequal";
export type AnimalSex = "unknown" | "male" | "female" | "both";
export interface AuditFacts {
  scope: "animal" | "cell" | "other";
  groups: string;
  total: string;
  perGroup: string;
  allocation: Allocation;
  groupCounts: string;
  sex: AnimalSex;
  age: string;
  unit: string;
  primary: string;
  basis: string;
  repeats: string;
  control: Answer;
  timing: Answer;
  genetic: Answer;
  efficiency: Answer;
  random: Answer;
  blind: Answer;
  readout:
    | "unknown"
    | "mrna"
    | "protein"
    | "phospho"
    | "phenotype"
    | "metastasis";
  claim:
    | "unknown"
    | "mrna"
    | "protein"
    | "phospho"
    | "phenotype"
    | "metastasis";
}
export const EMPTY_FACTS: AuditFacts = {
  scope: "other",
  groups: "",
  total: "",
  perGroup: "",
  allocation: "unknown",
  groupCounts: "",
  sex: "unknown",
  age: "",
  unit: "",
  primary: "",
  basis: "",
  repeats: "",
  control: "unknown",
  timing: "unknown",
  genetic: "unknown",
  efficiency: "unknown",
  random: "unknown",
  blind: "unknown",
  readout: "unknown",
  claim: "unknown",
};
export interface AuditIssue {
  id: string;
  name: string;
  status: "pass" | "risk" | "defect" | "unknown";
  finding: string;
  location: string;
  suggestion: string;
}
const cn: Record<string, number> = {
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
};
function number(s: string) {
  if (/^\d+$/.test(s)) return String(Number(s));
  if (cn[s]) return String(cn[s]);
  return "";
}
export function prefillPlan(text: string): AuditFacts {
  return prefillDetail(text).facts;
}
export function prefillDetail(text: string): {
  facts: AuditFacts;
  quotes: Record<string, string>;
} {
  const quotes: Record<string, string> = {};
  const note = (key: string, value: string) => {
    if (value) quotes[key] = value;
  };
  const f = { ...EMPTY_FACTS };
  const scopeText = text
    .replace(/读出层级：[^\n。]*/g, "")
    .replace(/结论层级：[^\n。]*/g, "");
  if (/小鼠|大鼠|动物|只鼠/.test(scopeText)) f.scope = "animal";
  else if (/细胞|培养|转染/.test(scopeText)) f.scope = "cell";
  const n = "([0-9一二两三四五六七八九十]+)";
  const groupsHit = text.match(new RegExp("((?:分为|分成|共)\\s*" + n + "\\s*组)"));
  f.groups = number(groupsHit?.[2] || "");
  note("groups", groupsHit?.[1] || "");
  const perHit = text.match(new RegExp("(每组\\s*" + n + "\\s*(?:只|个独立样本))"));
  f.perGroup = number(perHit?.[2] || "");
  note("perGroup", perHit?.[1] || "");
  const totalHit =
    text.match(new RegExp("((?:共|总计|总共|使用|采用)\\s*" + n + "\\s*只)")) ||
    (!f.perGroup ? text.match(new RegExp("(" + n + "\\s*只(?:小鼠|大鼠))")) : null);
  f.total = number(totalHit?.[2] || "");
  note("total", totalHit?.[1] || "");
  const unequal = text.match(
    /实验组\s*([0-9]+)\s*只[\s\S]{0,80}?对照组\s*([0-9]+)\s*只/,
  );
  if (/不等额|各组数量不同|各组不等/.test(text) || (unequal && unequal[1] !== unequal[2])) {
    f.allocation = "unequal";
    f.groupCounts = unequal ? `实验组 ${unequal[1]} 只，对照组 ${unequal[2]} 只` : "";
    note("allocation", unequal?.[0] || "不等额");
  }
  if (/雄性|雄鼠/.test(text) && /雌性|雌鼠/.test(text)) {
    f.sex = "both";
    note("sex", "雌雄");
  } else if (/雄性|雄鼠/.test(text)) {
    f.sex = "male";
    note("sex", text.match(/雄性|雄鼠/)?.[0] || "");
  } else if (/雌性|雌鼠/.test(text)) {
    f.sex = "female";
    note("sex", text.match(/雌性|雌鼠/)?.[0] || "");
  }
  const ageHit = text.match(/([0-9]+)\s*周龄/);
  if (ageHit) {
    f.age = ageHit[1];
    note("age", ageHit[0]);
  }
  f.repeats = number(
    text.match(new RegExp(n + "\\s*次(?:独立)?生物学重复"))?.[1] || "",
  );
  // Only unambiguous explicit declarations are prefilled; absence stays unknown.
  for (const [key, term] of [
    ["control", "对照组"],
    ["random", "随机分组"],
    ["blind", "盲法"],
  ] as const) {
    const negative = text.match(
      new RegExp(
        "((?:未设置|不设置|未设立|不设立|不设|未设|没有采用|没有设置|不采用|未采用|未进行|未做|不做|没有)\\s*" +
          term +
          ")",
      ),
    );
    const positive = text.match(
      new RegExp("((?:设置|设有|设立|采用|进行)\\s*" + term + ")"),
    );
    if (negative) {
      f[key] = "no";
      note(key, negative[1]);
    } else if (positive) {
      f[key] = "yes";
      note(key, positive[1]);
    }
  }
  if (/敲除|敲低|siRNA|shRNA/i.test(text)) f.genetic = "yes";
  if (/(?:未|不|没有)(?:进行|做)?(?:敲除|敲低)?效率验证/.test(text))
    f.efficiency = "no";
  else if (/验证(?:敲除|敲低)效率/.test(text)) f.efficiency = "yes";
  if (
    /仅(?:检测|测定|测量)|只(?:检测|测定|测量)/.test(text) &&
    /mRNA|qPCR/i.test(text)
  )
    f.readout = "mrna";
  const levels = [
    ["蛋白磷酸化", "phospho"],
    ["mRNA", "mrna"],
    ["蛋白表达", "protein"],
    ["迁移转移", "metastasis"],
    ["细胞表型", "phenotype"],
  ] as const;
  for (const [label, value] of levels) {
    if (text.includes("读出层级：" + label)) {
      f.readout = value;
      note("readout", "读出层级：" + label);
    }
    if (text.includes("结论层级：" + label)) {
      f.claim = value;
      note("claim", "结论层级：" + label);
    }
  }
  return { facts: f, quotes };
}
const count = (s: string) =>
  /^\d+$/.test(s) && Number(s) > 0 ? Number(s) : null;
export function auditPlan(f: AuditFacts): AuditIssue[] {
  const results: AuditIssue[] = [];
  const add = (
    id: string,
    name: string,
    status: AuditIssue["status"],
    finding: string,
    location: string,
    suggestion: string,
  ) => results.push({ id, name, status, finding, location, suggestion });
  add(
    "C1",
    "对照设置",
    f.control === "yes" ? "pass" : f.control === "no" ? "defect" : "unknown",
    f.control === "yes"
      ? "已确认设置对照；对照类型仍需与研究问题匹配。"
      : f.control === "no"
        ? "明确未设置对照，当前比较缺少必要参照。"
        : "未确认对照设置，不能把未提及直接视为不存在。",
    "确认信息 · 对照设置",
    "明确干预组与适用对照，写明各组处理差异；涉及机制特异性时论证是否需要回补或其他验证。",
  );
  const groups = count(f.groups),
    total = count(f.total),
    per = count(f.perGroup);
  if (f.allocation === "unequal")
    add(
      "C2",
      "样本分配",
      f.groupCounts.trim() ? "risk" : "unknown",
      f.groupCounts.trim()
        ? `已声明不等额分配（${f.groupCounts}）。等额公式不用于这组数字，各组之和需人工核对。`
        : "写了不等额分配，但没有逐组数量，无法核对总数。",
      "样本与分组 · 不等额分配",
      "逐组列出计划数量，并核对相加是否等于总数。",
    );
  else if (f.scope !== "animal")
    add(
      "C2",
      "样本分配",
      "unknown",
      "本项未使用动物计数检查；请按实际实验单位核对各组样本。",
      "样本与分组",
      "填写各组独立实验单位数量，区分生物学重复和技术重复。",
    );
  else if (groups && total && per && groups * per !== total)
    add(
      "C2",
      "样本分配",
      "defect",
      `${groups} 组 × 每组 ${per} 只 = ${groups * per} 只，与总数 ${total} 只不一致。`,
      "样本与分组 · 总数 / 组数 / 每组数量",
      "逐组列出计划分配、备用和可能脱落的动物数，修正数量矛盾后重新自检。",
    );
  else if (groups && total && total < groups)
    add(
      "C2",
      "样本分配",
      "defect",
      `${total} 只动物无法让 ${groups} 组各分配至少 1 只；请核对组数、总数与实验单位。`,
      "样本与分组",
      "先核对输入和分组设计，不据此自动增加动物数；按研究目标重新确定分配。",
    );
  else if (groups && per && (!total || groups * per === total))
    add(
      "C2",
      "样本分配",
      "pass",
      `已声明 ${groups} 组、每组 ${per} 只${total ? `、总计 ${total} 只` : ""}；这仅说明分配一致，不代表统计功效充分。`,
      "样本与分组",
      "继续核对样本量决定依据、独立实验单位及脱落处理。",
    );
  else
    add(
      "C2",
      "样本分配",
      "unknown",
      `${total ? `已填写总数 ${total} 只；` : ""}分组或每组数量未明确，无法核对分配。`,
      "样本与分组",
      "补充组数、各组数量及总数；若分配不等，请在方案中逐组说明，当前表单仅核对等额分组。",
    );
  const basis = f.basis.trim();
  add(
    "C3",
    "样本量依据",
    !basis ? "unknown" : "risk",
    !basis
      ? "没有提供样本量决定依据，不能仅凭动物数判断足够或不足。"
      : "已填写样本量依据，但当前工具不执行功效计算，也未核验参数与统计模型。",
    "样本与分组 · 样本量依据",
    `写明主要终点${f.primary ? "（" + f.primary + "）" : ""}、实验单位、预期效应、变异来源、显著性水平和目标功效；预实验或其他设计应说明相应理由，交由统计人员复核。`,
  );
  add(
    "C4",
    "独立重复与实验单位",
    f.unit.trim() && count(f.repeats) ? "pass" : "unknown",
    f.unit.trim() && count(f.repeats)
      ? `已声明实验单位“${f.unit}”与 ${f.repeats} 次生物学重复；未核验其独立性。`
      : "实验单位或独立重复次数尚不清楚；同一只动物的多次测量不能自动算作多个独立样本。",
    "样本与分组 · 实验单位 / 重复次数",
    "明确独立实验单位与重复层级，将技术重复、重复测量与独立生物学重复分开记录。",
  );
  add(
    "C5",
    "干预与检测时序",
    f.timing === "yes" ? "pass" : f.timing === "no" ? "defect" : "unknown",
    f.timing === "yes"
      ? "已确认先干预后检测；具体时间窗口仍需结合机制核对。"
      : f.timing === "no"
        ? "已确认用于支持干预结论的检测发生在干预之前，当前时序不支持该推断。"
        : "干预与主要检测的先后关系待确认。",
    "确认信息 · 干预后检测",
    "写明干预、基线、取样和终点检测时间；基线测量可在干预前，但不能代替干预后的终点检测。",
  );
  const efficiency =
    f.genetic === "no"
      ? "pass"
      : f.genetic === "unknown"
        ? "unknown"
        : f.efficiency === "yes"
          ? "pass"
          : f.efficiency === "no"
            ? "defect"
            : "unknown";
  add(
    "C6",
    "干预有效性验证",
    efficiency,
    f.genetic === "no"
      ? "本项的基因敲除或敲低效率检查不适用；其他干预仍需相应验证。"
      : efficiency === "pass"
        ? "已确认包含效率验证，仍需说明方法、阈值及验证时点。"
        : efficiency === "defect"
          ? "进行了基因敲除或敲低，但明确未验证效率，后续表型难以归因。"
          : "是否涉及基因干预及其效率验证仍待确认。",
    "确认信息 · 基因干预 / 效率验证",
    "在后续表型检测前安排适合该体系的干预有效性验证，并预先定义质量标准；不要直接套用统一百分比。",
  );
  const claim = f.claim,
    read = f.readout;
  const mismatch =
    (read === "mrna" &&
      ["protein", "phospho", "phenotype", "metastasis"].includes(claim)) ||
    (read === "protein" && ["phospho", "metastasis"].includes(claim)) ||
    (claim === "metastasis" && read !== "metastasis" && read !== "unknown");
  add(
    "C7",
    "读出与结论层级",
    read === "unknown" || claim === "unknown"
      ? "unknown"
      : mismatch
        ? "defect"
        : read === claim
          ? "pass"
          : "unknown",
    mismatch
      ? "当前读出层级不能直接支撑所声明的结论；表达变化不能自动代表磷酸化或转移变化。"
      : read === claim && read !== "unknown"
        ? "读出与结论标签处于同一层级；标签匹配不代表机制已经被证明。"
        : "读出、结论或两者的支持关系仍需人工核对。",
    "确认信息 · 检测层级 / 结论层级",
    "选择与结论相符的直接检测，或将结论收窄到实际测量的层级；因果机制仍需适当干预与对照。",
  );
  add(
    "C8",
    "随机化与盲法",
    f.random === "yes" && f.blind === "yes"
      ? "pass"
      : f.random === "no" || f.blind === "no"
        ? "risk"
        : "unknown",
    f.random === "yes" && f.blind === "yes"
      ? "已确认随机分配和盲法，实施细节待方案说明。"
      : "随机化或盲法未充分确认；不适用时也应说明理由。",
    "确认信息 · 随机分组 / 盲法",
    "补充分组分配方法、检测与分析阶段的盲法安排；如不适用，说明原因。",
  );
  if (f.scope === "animal") {
    const sexLabel =
      f.sex === "male" ? "雄性" : f.sex === "female" ? "雌性" : f.sex === "both" ? "雌雄都有" : "";
    const ready = f.sex !== "unknown" && f.age.trim().length > 0;
    add(
      "C9",
      "动物性别与周龄",
      ready ? "pass" : "unknown",
      ready
        ? `已声明${sexLabel}、${f.age} 周龄。声明本身不代表分组已经平衡。`
        : "动物实验尚未同时写明性别和周龄。没写保持待确认，不据此判成设计错误。",
      "样本与分组 · 性别 / 周龄",
      "写明性别和周龄；雌雄或周龄混用时说明如何分配到各组。",
    );
  }
  return results;
}
export const AUDIT_EXAMPLE =
  "使用五只小鼠，分为两组进行基因敲低实验。未设置对照组，未进行敲低效率验证。48 小时后仅检测下游基因 mRNA，计划得出通路磷酸化改变并影响肿瘤生长的结论。";
export function alternatives(f: AuditFacts) {
  return [
    {
      title: "方向一 · 先补齐设计信息",
      text: "保留当前研究问题，补充各组处理、独立实验单位、每组数量、主要终点和样本量决定依据；先解决数量矛盾与信息缺口，再复核方案。",
    },
    {
      title: "方向二 · 用预实验完善依据",
      text: "当预期效应和变异资料不足时，考虑是否需要探索性预实验以估计可行性与变异，再由统计人员制定正式设计；不据当前提示直接扩大动物数量。",
    },
    {
      title: "方向三 · 收窄结论或补直接读出",
      text:
        f.readout === "mrna"
          ? "若当前只测 mRNA，先将结论限制在转录表达变化；如确需磷酸化或表型结论，再补充相应检测、干预验证和适用对照。"
          : "让研究结论保持在现有直接测量能够支持的范围；确需更强机制结论时，再安排针对性验证。",
    },
  ];
}
export function confirmedSummary(f: AuditFacts): string {
  const names: Record<string, string> = {
    unknown: "待确认",
    mrna: "mRNA / 转录表达",
    protein: "蛋白表达",
    phospho: "蛋白磷酸化",
    phenotype: "细胞 / 动物表型",
    metastasis: "迁移 / 转移相关读出",
  };
  const yn = (a: Answer) =>
    a === "yes" ? "明确安排" : a === "no" ? "明确未安排" : "待确认";
  return [
    `实验体系：${f.scope === "animal" ? "动物实验" : f.scope === "cell" ? "细胞实验" : "待确认 / 其他"}。`,
    f.scope === "animal"
      ? `样本分配：${f.allocation === "unequal" ? "不等额，" + (f.groupCounts || "逐组数量待确认") : `${f.groups || "待确认"} 组，总计 ${f.total || "待确认"} 只，每组 ${f.perGroup || "待确认"} 只`}。性别：${f.sex === "male" ? "雄性" : f.sex === "female" ? "雌性" : f.sex === "both" ? "雌雄都有" : "待确认"}；周龄：${f.age || "待确认"}。`
      : `分组数量：${f.groups || "待确认"}；样本分配应按独立实验单位逐组列明。`,
    `独立实验单位：${f.unit || "待确认"}；生物学重复：${f.repeats || "待确认"} 次。`,
    `主要终点：${f.primary || "待确认"}；样本量决定依据：${f.basis || "待补充"}。`,
    `对照：${yn(f.control)}；干预后终点检测：${yn(f.timing)}；随机分组：${yn(f.random)}；盲法：${yn(f.blind)}。`,
    `是否涉及基因干预：${f.genetic === "yes" ? "是" : f.genetic === "no" ? "否" : "待确认"}；效率验证：${yn(f.efficiency)}。`,
    `当前读出标签：${names[f.readout]}；结论层级标签：${names[f.claim]}。`,
    "此摘要按本次确认信息整理，可能与原始粘贴方案不同；需由研究者核对并写入正式方案。",
  ].join("\n");
}
