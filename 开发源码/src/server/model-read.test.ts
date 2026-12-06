import { describe, expect, it } from "vitest";
import { AUDIT_EXAMPLE } from "../domain/plan-audit";
import { readPlanText, readReasonText } from "./model-read";
import { ModelUnavailable } from "./model";

const sentence = "敲低某个激酶，通过减少底物磷酸化，从而降低细胞增殖。";

describe("模型摘录必须能在原文里对上", () => {
  it("摘句不在原文、或把否定说成已设置时，退回规则结果，并丢掉编造的文献", async () => {
    let system = "";
    const result = await readPlanText(AUDIT_EXAMPLE, async (prompt) => {
      system = prompt;
      return {
        control: "yes",
        total: "80",
        papers: [{ pmid: "12345678" }],
        quotes: {
          control: "未设置对照组",
          total: "使用五只",
        },
      };
    });
    const facts = result.body.facts as { control: string; total: string };
    expect(system).toContain("不要编造");
    expect(result.status).toBe(200);
    expect(facts.control).toBe("no");
    expect(facts.total).toBe("5");
    expect(JSON.stringify(result.body)).not.toContain("12345678");
  });

  it("原文里写明的磷酸化可以作为结论层级，对不上的每组数量保持空白", async () => {
    const result = await readPlanText(AUDIT_EXAMPLE, async () => ({
      claim: "phospho",
      perGroup: "3",
      quotes: {
        claim: "计划得出通路磷酸化改变并影响肿瘤生长的结论。",
        perGroup: "每组三只",
      },
    }));
    const facts = result.body.facts as { claim: string; perGroup: string };
    expect(result.body.source).toBe("model");
    expect(facts.claim).toBe("phospho");
    expect(facts.perGroup).toBe("");
    expect(result.body.accepted).toEqual(["claim"]);
  });

  it("假设环节必须是原文，边保持为空", async () => {
    const invented = await readReasonText(sentence, async () => ({
      nodes: ["敲低激酶", "底物磷酸化下降", "细胞停止增殖"],
    }));
    const item = invented.body.case as { nodes: string[]; states: string[]; edges: unknown[][] };
    expect(invented.body.source).toBe("rules");
    expect(item.nodes).toEqual(["敲低某个激酶", "减少底物磷酸化", "降低细胞增殖"]);
    expect(item.states).toEqual(["missing", "missing"]);
    expect(item.edges).toEqual([[], []]);

    let prompt = "";
    const copied = await readReasonText(sentence, async (_system, user) => {
      prompt = user;
      return {
        nodes: ["降低细胞增殖", "敲低某个激酶", "减少底物磷酸化"],
        boundary: "某个实验室",
      };
    });
    expect(prompt).toContain("本地因果草稿");
    expect(prompt).toContain("敲低某个激酶");
    const next = copied.body.case as { nodes: string[]; boundary: string; edges: unknown[][] };
    expect(copied.body.source).toBe("model");
    expect(next.nodes).toEqual(["敲低某个激酶", "减少底物磷酸化", "降低细胞增殖"]);
    expect(next.boundary).toBe("待确认的实验体系");
    expect(next.edges).toEqual([[], []]);
  });

  it("密钥被拒绝时不把本地草稿说成模型结果", async () => {
    const result = await readReasonText(sentence, async () => {
      throw new ModelUnavailable(401, "密钥未被这个接口接受。");
    });
    expect(result.status).toBe(401);
    expect(result.body.case).toBeUndefined();
    expect(result.body.error).toBe("密钥未被这个接口接受。");
  });
});
