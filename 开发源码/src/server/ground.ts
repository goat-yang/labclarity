import {
  prefillDetail,
  type Answer,
  type AuditFacts,
} from "../domain/plan-audit";

const LEVEL_CUES: Record<string, RegExp> = {
  mrna: /mRNA|转录/i,
  protein: /蛋白/,
  phospho: /磷酸化|pERK|p-ERK/i,
  phenotype: /表型|增殖|凋亡|肿瘤/,
  metastasis: /转移|迁移/,
};

export function compact(value: string) {
  return value.replace(/\s+/g, "");
}

export function quoteFound(source: string, quote: string) {
  const text = quote.trim();
  if (text.length < 2 || text.length > 240) return false;
  return compact(source).includes(compact(text));
}

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" ? value.trim() : "";
}

function quoteFor(raw: Record<string, unknown>, key: string) {
  const quotes = record(raw.quotes);
  return text(quotes?.[key]).slice(0, 240);
}

function supportsCount(
  quote: string,
  key: "groups" | "total" | "perGroup" | "repeats",
  value: string,
) {
  // A digit anywhere in a quote cannot justify a count for a different field.
  return prefillDetail(quote).facts[key] === value;
}

function supportsAnswer(quote: string, value: Answer, key:string) {
  const cues:Record<string,RegExp>={control:/对照|空白|vehicle/i,random:/随机/,blind:/盲/,genetic:/敲除|敲低|siRNA|shRNA/i,efficiency:/效率|敲除验证|敲低验证/,timing:/(干预|处理|转染|给药).*?(检测|取样|测量)|(检测|取样|测量).*?(干预|处理|转染|给药)/};
  if(!cues[key]?.test(quote)) return false;
  const negative = /未|没有|无|并不|不是/.test(quote);
  if (value === "no") return negative;
  if (value === "yes")
    return (
      !negative && /设置|采用|进行|安排|验证|随机|盲|对照|检测|有/.test(quote)
    );
  return false;
}

function supportsLevel(quote: string, value: string) {
  const cue = LEVEL_CUES[value];
  if (!cue) return false;
  if (
    value === "phenotype" &&
    /读出层级：细胞表型|结论层级：细胞表型/.test(quote) &&
    !/增殖|凋亡|肿瘤|动物/.test(quote)
  ) {
    return false;
  }
  return cue.test(quote);
}

export function groundPlan(source: string, model: unknown) {
  const base = prefillDetail(source);
  const raw = record(model);
  if (!raw) return { ...base, accepted: [] as string[] };
  const facts: AuditFacts = { ...base.facts };
  const quotes = { ...base.quotes };
  const accepted: string[] = [];
  const take = (key: string, value: string, ok: boolean) => {
    if (!value || !ok) return;
    const quote = quoteFor(raw, key);
    if (!quoteFound(source, quote)) return;
    (facts as unknown as Record<string, string>)[key] = value;
    quotes[key] = quote;
    accepted.push(key);
  };

  const scope = text(raw.scope);
  if (scope === "animal") {
    take("scope", scope, /小鼠|大鼠|动物|只鼠/.test(quoteFor(raw, "scope")));
  } else if (scope === "cell") {
    const quote = quoteFor(raw, "scope");
    take(
      "scope",
      scope,
      /细胞|培养|转染/.test(quote) &&
        !/^读出层级：细胞表型|结论层级：细胞表型$/.test(quote.trim()),
    );
  }

  for (const key of ["groups", "total", "perGroup", "repeats"] as const) {
    const value = text(raw[key]).replace(/^0+(?=\d)/, "");
    take(
      key,
      /^\d{1,6}$/.test(value) && Number(value) > 0 ? String(Number(value)) : "",
      supportsCount(quoteFor(raw, key), key, value),
    );
  }

  const allocation = text(raw.allocation);
  if (allocation === "unequal") {
    take(
      "allocation",
      allocation,
      /不等额|各组不等|各组数量不同/.test(quoteFor(raw, "allocation")),
    );
  } else if (allocation === "equal") {
    take(
      "allocation",
      allocation,
      /等额|每组/.test(quoteFor(raw, "allocation")),
    );
  }

  for (const key of ["groupCounts", "unit", "primary", "basis"] as const) {
    const value = text(raw[key]).slice(0, 200);
    take(
      key,
      value.length >= 2 ? value : "",
      compact(quoteFor(raw, key)).includes(compact(value)),
    );
  }
  const age = text(raw.age).slice(0, 40);
  take(
    "age",
    age,
    compact(quoteFor(raw, "age")).includes(compact(age)) &&
      /周/.test(quoteFor(raw, "age")),
  );

  const sex = text(raw.sex);
  const sexQuote = quoteFor(raw, "sex");
  if (sex === "both")
    take("sex", sex, /雄/.test(sexQuote) && /雌/.test(sexQuote));
  if (sex === "male")
    take("sex", sex, /雄/.test(sexQuote) && !/雌/.test(sexQuote));
  if (sex === "female")
    take("sex", sex, /雌/.test(sexQuote) && !/雄/.test(sexQuote));

  for (const key of [
    "control",
    "timing",
    "genetic",
    "efficiency",
    "random",
    "blind",
  ] as const) {
    const value = text(raw[key]);
    if (value === "yes" || value === "no")
      take(key, value, supportsAnswer(quoteFor(raw, key), value, key));
  }
  for (const key of ["readout", "claim"] as const) {
    const value = text(raw[key]);
    take(key, value, supportsLevel(quoteFor(raw, key), value));
  }
  return { facts, quotes, accepted };
}

export function groundNodes(source: string, model: unknown) {
  const raw = record(model);
  if (!raw || !Array.isArray(raw.nodes)) return null;
  const sourceText = compact(source);
  const nodes: string[] = [];
  for (const item of raw.nodes) {
    if (typeof item !== "string") continue;
    const node = compact(item);
    if (node.length < 2 || node.length > 40 || node === sourceText) continue;
    if (!sourceText.includes(node) || nodes.includes(node)) continue;
    nodes.push(node);
  }
  if (nodes.length < 2) return null;
  const placed = nodes
    .map((node) => ({ node, at: sourceText.indexOf(node) }))
    .filter((item) => item.at >= 0)
    .sort((a, b) => a.at - b.at);
  const ordered: string[] = [];
  let cursor = -1;
  for (const item of placed) {
    if (item.at < cursor) continue;
    ordered.push(item.node);
    cursor = item.at + item.node.length;
  }
  if (ordered.length < 2) return null;
  const boundary = text(raw.boundary);
  const boundaryNode = compact(boundary);
  return {
    nodes: ordered.slice(0, 8),
    boundary:
      boundaryNode.length >= 2 &&
      boundaryNode.length <= 40 &&
      sourceText.includes(boundaryNode)
        ? boundaryNode
        : "待确认的实验体系",
  };
}
