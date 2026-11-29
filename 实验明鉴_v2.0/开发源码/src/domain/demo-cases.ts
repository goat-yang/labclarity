import { classifyPapers, type EvidenceKind } from "./engine";

export type LinkState = EvidenceKind;
export interface ReasonPaper {
  source: string;
  title: string;
  experimentType: "interventional" | "observational";
  summary: string;
  conclusion: string;
  supports?: boolean;
}
export interface ReasonCase {
  id: string;
  title: string;
  tag: string;
  input: string;
  nodes: string[];
  boundary: string;
  edges: ReasonPaper[][];
  states: LinkState[];
  score: number;
  conclusion: string;
  gap: string;
  suggestion: string;
  confound?: string;
  confoundNote?: string;
}
export const STATE_LABEL: Record<LinkState, string> = {
  direct: "直接支持",
  indirect: "间接支持",
  missing: "证据缺失",
};

function build(
  draft: Omit<
    ReasonCase,
    "tag" | "states" | "score" | "conclusion" | "gap" | "suggestion"
  >,
): ReasonCase {
  const states = draft.edges.map((papers) => classifyPapers(papers));
  const score = Math.round(
    (states.reduce((sum, state) => sum + (state === "direct" ? 1 : state === "indirect" ? 0.5 : 0), 0) /
      states.length) *
      100,
  );
  const missing = states.findIndex((state) => state === "missing");
  const from = missing >= 0 ? draft.nodes[missing] : "";
  const to = missing >= 0 ? draft.nodes[missing + 1] : "";
  const suggestion =
    missing >= 0
      ? `缺的是「${from}」和「${to}」之间的直接验证。建议在${draft.boundary}里干预前者，并直接测量后者。不要用前后两段间接证据把这一环补上。`
      : draft.confoundNote ||
        "当前各环都有干预性证据。结果仍限于所引论文的实验体系，不能外推成任意场景都成立。";
  const gap =
    missing >= 0
      ? `断在「${from}」到「${to}」。挂上的材料没有把这一环证明成直接因果。`
      : draft.confoundNote || "各环都由干预性证据闭合。";
  const conclusion =
    missing >= 0
      ? "链路不完整。间接或相关材料留在对应的边上，但不能把断环写成已经成立。"
      : draft.confound
        ? "主链各环有干预性证据，但假设没写的因素还挂在旁边。不能把这条链看成没有保留条件。"
        : "每一环都有干预性证据，链路可以闭合。";
  const tag =
    missing >= 0 ? "中间断链" : draft.confound ? "混杂警示" : states.includes("indirect") ? "含间接证据" : "完整链路";
  return { ...draft, states, score, tag, conclusion, gap, suggestion };
}

export const REASON_CASES: ReasonCase[] = [
  build({
    id: "A",
    title: "KRAS G12C 与细胞增殖",
    input: "用 KRAS G12C 抑制剂处理肿瘤细胞，会降低 pERK，从而抑制细胞增殖。",
    nodes: ["KRAS G12C 抑制剂", "pERK 下降", "细胞增殖下降"],
    boundary: "带有 KRAS G12C 的肿瘤细胞",
    edges: [
      [
        {
          source: "Canon 等，Nature，2019",
          title: "The clinical KRAS(G12C) inhibitor AMG 510 drives anti-tumour immunity",
          experimentType: "interventional",
          summary: "用 AMG 510 处理 KRAS G12C 细胞后，直接测到 p-ERK 下降。",
          conclusion: "KRAS G12C 抑制剂能降低 pERK。",
        },
      ],
      [
        {
          source: "Canon 等，Nature，2019",
          title: "The clinical KRAS(G12C) inhibitor AMG 510 drives anti-tumour immunity",
          experimentType: "interventional",
          summary: "MEK 抑制剂 trametinib 压低 p-ERK，并影响这批 KRAS G12C 细胞的活力。",
          conclusion: "压低 ERK 通路后，细胞增殖受到抑制。",
        },
        {
          source: "Hallin 等，Cancer Discovery，2020",
          title: "The KRAS G12C inhibitor MRTX849 provides insight toward therapeutic susceptibility of KRAS-mutant cancers",
          experimentType: "interventional",
          supports: false,
          summary: "使用 MRTX849 后，直接测到 KRAS G12C 肿瘤细胞的增殖受到抑制。这篇支持的是抑制剂到增殖，不单独证明「pERK 下降导致增殖下降」，所以不把这一环算成由它接上。",
          conclusion: "",
        },
      ],
    ],
  }),
  build({
    id: "B",
    title: "miR-34 与化疗耐药",
    input: "上调 miR-34，通过降低 Bcl-2、促进细胞凋亡，逆转胰腺癌化疗耐药。",
    nodes: ["miR-34 上调", "Bcl-2 下降", "细胞凋亡增加", "化疗耐药逆转"],
    boundary: "胰腺癌细胞",
    edges: [
      [
        {
          source: "Ji 等，PLoS ONE，2009",
          title: "MicroRNA miR-34 Inhibits Human Pancreatic Cancer Tumor-Initiating Cells",
          experimentType: "interventional",
          summary: "在 MiaPaCa-2 和 BxPC3 中用模拟物或慢病毒恢复 miR-34 后，Bcl-2 下降。",
          conclusion: "恢复 miR-34 可以降低 Bcl-2。",
        },
      ],
      [
        {
          source: "Ji 等，PLoS ONE，2009",
          title: "MicroRNA miR-34 Inhibits Human Pancreatic Cancer Tumor-Initiating Cells",
          experimentType: "observational",
          summary: "同一批恢复 miR-34 的实验里，Bcl-2 下降和凋亡增加一起出现。文章没有单独回补或敲低 Bcl-2，来证明凋亡这一步依赖 Bcl-2。",
          conclusion: "Bcl-2 下降与凋亡增加同时出现，尚不能单独证明前者导致后者。",
        },
      ],
      [
        {
          source: "Ji 等，PLoS ONE，2009",
          title: "MicroRNA miR-34 Inhibits Human Pancreatic Cancer Tumor-Initiating Cells",
          experimentType: "interventional",
          supports: false,
          summary: "恢复 miR-34 后，MiaPaCa-2 对吉西他滨、顺铂和多西他赛更敏感，凋亡也增加。干预的是 miR-34，不是凋亡本身，所以不能把「凋亡增加导致化疗耐药逆转」写成已经接上。",
          conclusion: "",
        },
      ],
    ],
  }),
  build({
    id: "C",
    title: "PD-1 抗体与肿瘤缩小",
    input: "PD-1 抗体会增强 T 细胞杀伤，从而使肿瘤缩小。",
    nodes: ["PD-1 抗体", "T 细胞杀伤增强", "肿瘤缩小"],
    boundary: "含有功能正常 T 细胞的荷瘤体系",
    confound: "其他抑制性受体仍可能抑制 T 细胞",
    confoundNote:
      "假设没有写 LAG-3。Woo 等看到 PD-1 与 LAG-3 会一起抑制 T 细胞，单阻断 PD-1 往往清不掉肿瘤。它不是已经证明的一环。建议增加能分开这条通路的对照，而不是把主链涂掉。",
    edges: [
      [
        {
          source: "Tumeh 等，Nature，2014",
          title: "PD-1 blockade induces responses by inhibiting adaptive immune resistance",
          experimentType: "interventional",
          summary: "接受 pembrolizumab 后，应答者瘤内 CD8 T 细胞增殖，颗粒酶 B 增多。",
          conclusion: "PD-1 抗体可以增强瘤内 T 细胞的杀伤活动。",
        },
      ],
      [
        {
          source: "Morgan 等，Science，2006",
          title: "Cancer regression in patients after transfer of genetically engineered lymphocytes",
          experimentType: "interventional",
          summary: "把具有杀伤功能的 T 细胞输入患者后，部分肿瘤消退。",
          conclusion: "增强 T 细胞杀伤可以直接使肿瘤缩小。",
        },
      ],
    ],
  }),
];

export function matchReason(text: string) {
  const normalized = text.trim().replace(/\s/g, "");
  return REASON_CASES.find((item) => item.input.replace(/\s/g, "") === normalized);
}

export function repairDraft(item: ReasonCase) {
  const index = item.states.findIndex((state) => state === "missing");
  if (index < 0) return "";
  return [
    `补链实验草稿。来自假设：${item.input}`,
    `需要补的一环：${item.nodes[index]} → ${item.nodes[index + 1]}。`,
    item.suggestion,
    "对象：待确认。",
    "对照：待确认。请写明与这一环对应的对照。",
    `检测：直接测量「${item.nodes[index + 1]}」。`,
    "预期结果：待确认。",
  ].join("\n");
}

export const AUDIT_SEED_KEY = "labclarity-audit-seed";
