export type LinkState = "direct" | "indirect" | "missing";
export interface ReasonCase {
  id: string;
  title: string;
  tag: string;
  input: string;
  nodes: string[];
  boundary: string;
  score: number;
  states: LinkState[];
  conclusion: string;
  gap: string;
  suggestion: string;
  confound?: string;
}
export const REASON_CASES: ReasonCase[] = [
  {
    id: "A",
    title: "lncRNA 与肿瘤增殖",
    tag: "完整链路",
    input:
      "敲除长链非编码 RNA，通过上调抑癌蛋白抑制激酶磷酸化，进而抑制结直肠癌细胞增殖。",
    nodes: ["敲除 lncRNA", "抑癌蛋白上调", "激酶磷酸化下降", "细胞增殖下降"],
    boundary: "结直肠癌 · 体外细胞模型",
    score: 100,
    states: ["direct", "direct", "direct"],
    conclusion: "预设链路完整，三段机制关系均配置直接支持。",
    gap: "本剧本未设置缺失环节。体外结果的适用范围仍限于当前模型。",
    suggestion: "在体外表型验证基础上增加动物实验层级，检查模型间的一致性。",
  },
  {
    id: "B",
    title: "miRNA 与化疗耐药",
    tag: "中间断链",
    input:
      "上调某微小 RNA，通过降低抗凋亡蛋白、促进细胞凋亡，逆转胰腺癌化疗耐药。",
    nodes: ["微小 RNA 上调", "抗凋亡蛋白下降", "细胞凋亡增加", "化疗耐药逆转"],
    boundary: "胰腺癌 · 耐药细胞模型",
    score: 55,
    states: ["direct", "indirect", "missing"],
    conclusion: "链路不完整，现有支持不足以推出化疗耐药逆转。",
    gap: "抗凋亡蛋白下降与化疗耐药逆转之间缺乏直接因果验证；凋亡相关性不能替代药物敏感性读出。",
    suggestion:
      "在上调微小 RNA 的耐药细胞中回补抗凋亡蛋白，同步检测凋亡比例和化疗药物剂量反应，验证耐药逆转是否依赖该蛋白。",
  },
  {
    id: "C",
    title: "高脂饮食与糖代谢",
    tag: "混杂警示",
    input: "高脂饮食通过升高某个代谢因子，改善小鼠糖代谢。",
    nodes: ["高脂饮食", "代谢因子升高", "代谢信号改变", "糖代谢改善"],
    boundary: "小鼠 · 饮食干预模型",
    score: 74,
    states: ["direct", "indirect", "direct"],
    conclusion: "存在潜在混杂因素，当前链路需要保留解释边界。",
    gap: "肠道菌群可同时影响代谢因子和糖代谢，当前设计尚未分离该路径。",
    suggestion:
      "增加菌群干预组，并在相同饮食条件下比较代谢因子与糖代谢读出，以区分菌群效应与目标通路效应。",
    confound: "肠道菌群改变",
  },
];
export const STATE_LABEL: Record<LinkState, string> = {
  direct: "直接支持",
  indirect: "间接支持",
  missing: "证据缺失",
};
export function matchReason(text: string) {
  return REASON_CASES.find(
    (c) => c.input.replace(/\s/g, "") === text.trim().replace(/\s/g, ""),
  );
}
