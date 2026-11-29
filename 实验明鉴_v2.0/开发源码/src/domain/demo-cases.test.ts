import { describe, expect, it } from "vitest";
import { REASON_CASES, repairDraft } from "./demo-cases";

describe("假设剧本按论文计算边的状态", () => {
  it("KRAS 两环都是直接证据", () => {
    const item = REASON_CASES[0];
    expect(item.states).toEqual(["direct", "direct"]);
    expect(item.tag).toBe("完整链路");
    expect(item.edges[0][0].source).toContain("Canon");
  });

  it("miR-34 依次为直接、间接、缺失", () => {
    const item = REASON_CASES[1];
    expect(item.states).toEqual(["direct", "indirect", "missing"]);
    expect(item.tag).toBe("中间断链");
    expect(item.suggestion).toContain("细胞凋亡增加");
    expect(item.suggestion).toContain("化疗耐药逆转");
    expect(item.suggestion).toContain("不要用前后两段间接证据");
    expect(repairDraft(item)).toContain("补链实验草稿");
  });

  it("PD-1 主链可闭合，混杂单独挂出", () => {
    const item = REASON_CASES[2];
    expect(item.states.every((state) => state === "direct")).toBe(true);
    expect(item.confoundNote).toContain("LAG-3");
    expect(item.tag).toBe("混杂警示");
    expect(repairDraft(item)).toBe("");
  });
});
