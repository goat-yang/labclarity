import { describe, expect, it } from "vitest";
import { evaluateScript, matchScript } from "./engine";
import { SCRIPTS } from "./scripts";

const complete = SCRIPTS[0];
const broken = SCRIPTS[1];
const confound = SCRIPTS[2];

describe("三套演示", () => {
  it("完整链三环都由干预性证据闭合", () => {
    const result = evaluateScript(complete);
    expect(result.verdictLabel).toBe("链路完整");
    expect(result.edges.map((edge) => edge.status)).toEqual([
      "supported",
      "supported",
      "supported",
    ]);
    expect(result.breakEdge).toBeNull();
    expect(result.suggestion).toBeNull();
    expect(result.script.confounders).toHaveLength(0);
    expect(result.steps.every((step) => !step.headline.includes("！！！"))).toBe(true);
    expect(result.steps[0].detail).toContain("Canon");
  });

  it("断链时前两环成立也不能推出表型", () => {
    const result = evaluateScript(broken);
    expect(result.verdictLabel).toBe("链路不完整");
    expect(result.edges.map((edge) => edge.status)).toEqual(["supported", "supported", "broken"]);
    expect(result.breakEdge?.ring).toBe(3);
    expect(result.breakEdge?.fromName).toBe("IDO1 抑制");
    expect(result.breakEdge?.toName).toBe("肿瘤缩小");
    expect(result.suggestion).toContain("IDO1 抑制");
    expect(result.suggestion).toContain("肿瘤缩小");
    expect(result.suggestion).toContain("不要用前后两段间接证据");
    expect(result.report).not.toContain("已经成立");
    const direct = result.edges[2];
    expect(direct.evidences.some((item) => item.supports === false)).toBe(true);
    expect(direct.status).toBe("broken");
    const brokenStep = result.steps[2];
    expect(brokenStep.headline.startsWith("！！！")).toBe(true);
    expect(brokenStep.detail.startsWith("！！！")).toBe(true);
    expect(result.steps[0].headline.startsWith("！！！")).toBe(false);
    expect(result.steps[0].detail).toContain("Koblish");
    expect(brokenStep.detail).toContain("Long");
    expect(brokenStep.detail).toContain("不能推出");
  });

  it("混杂单独挂出，主链仍可完整", () => {
    const result = evaluateScript(confound);
    expect(result.verdictLabel).toBe("链路完整");
    expect(result.edges.every((edge) => edge.status === "supported")).toBe(true);
    expect(result.script.confounders).toHaveLength(1);
    expect(result.caveat).toContain("没有保留条件");
    expect(result.edges.some((edge) => edge.from === "lag3" || edge.to === "lag3")).toBe(false);
  });

  it("同一句假设两次得到同一张图", () => {
    const left = evaluateScript(matchScript(complete.hypothesis)!);
    const right = evaluateScript(matchScript(`  ${complete.hypothesis}  `)!);
    expect(JSON.stringify(left)).toBe(JSON.stringify(right));
  });

  it("证据脚本里没有的句子不会被编成链", () => {
    expect(matchScript("抑制 A，会通过 B，导致表型 C")).toBeNull();
    expect(matchScript("")).toBeNull();
    expect(matchScript(complete.aliases[0])?.id).toBe(complete.id);
  });

  it("只有观察性材料时保持间接，不涂成因果", () => {
    const script = {
      ...complete,
      evidences: complete.evidences.map((item) =>
        item.id === "kras-mp-1" ? { ...item, experimentType: "observational" as const } : item,
      ),
    };
    const result = evaluateScript(script);
    expect(result.edges[1].status).toBe("indirect");
    expect(result.verdictLabel).toBe("链路不完整");
    expect(result.steps[1].headline).toBe("这一步只有间接证据");
    expect(result.report).toContain("间接证据");
  });

  it("拿掉干预性证据后，这一环会断", () => {
    const script = {
      ...complete,
      evidences: complete.evidences.filter((item) => item.id !== "kras-ip-1"),
    };
    const result = evaluateScript(script);
    expect(result.verdictLabel).toBe("链路不完整");
    expect(result.breakEdge?.id).toBe("kras-ip");
    expect(result.edges[0].status).toBe("supported");
  });
});
