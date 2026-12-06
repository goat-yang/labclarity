import { describe, expect, it } from "vitest";
import { assignPaper, draftReason, paperCatalog, REASON_CASES, repairDraft } from "./demo-cases";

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

  it("IDO1 的线性两环成立，直接试验仍然接不上", () => {
    const item = REASON_CASES.find((entry) => entry.id === "D")!;
    expect(item.states).toEqual(["direct", "direct"]);
    expect(item.directState).toBe("missing");
    expect(item.tag).toBe("直接试验未接上");
    expect(repairDraft(item)).toContain("读出层级：细胞表型");
    expect(repairDraft(item)).toContain("IDO1 抑制");
  });

  it("对不上预设剧本的句子拆成全缺失的链，只能挂已有论文", () => {
    const item = draftReason("敲低某个激酶，通过减少底物磷酸化，从而降低细胞增殖。");
    expect(item?.nodes).toEqual(["敲低某个激酶", "减少底物磷酸化", "降低细胞增殖"]);
    expect(item?.states.every((state) => state === "missing")).toBe(true);
    const paper = paperCatalog()[0];
    const next = assignPaper(item!, 0, paper, "direct");
    expect(next.states[0]).toBe("direct");
    expect(next.edges[0][0].summary).toContain("使用者指定");
    expect(assignPaper(REASON_CASES[0], 0, paper, "direct")).toBe(REASON_CASES[0]);
  });

  it("没有逗号、或只有会和从而时，仍拆成缺失的链", () => {
    expect(draftReason("敲低STAT3通过降低PD-L1从而恢复T细胞杀伤")?.nodes).toEqual([
      "敲低STAT3",
      "降低PD-L1",
      "恢复T细胞杀伤",
    ]);
    const viaHui = draftReason("抑制某通路会减少下游磷酸化，从而使细胞停止增殖。");
    expect(viaHui?.nodes).toEqual(["抑制某通路", "减少下游磷酸化", "细胞停止增殖"]);
    expect(viaHui?.states.every((state) => state === "missing")).toBe(true);
    expect(draftReason("肿瘤会缩小")).toBeNull();
  });

  it("一段话按因果顺序拆成多环，边仍然全缺失", () => {
    const item = draftReason(
      "在荷瘤小鼠中，抑制IDO1会降低犬尿氨酸。犬尿氨酸下降后，T细胞抑制减弱，从而恢复T细胞杀伤，最终使肿瘤缩小。",
    );
    expect(item?.boundary).toBe("荷瘤小鼠");
    expect(item?.nodes).toEqual([
      "抑制IDO1",
      "降低犬尿氨酸",
      "犬尿氨酸下降后",
      "T细胞抑制减弱",
      "恢复T细胞杀伤",
      "肿瘤缩小",
    ]);
    expect(item?.states.every((state) => state === "missing")).toBe(true);
    expect(item?.edges.every((edge) => edge.length === 0)).toBe(true);
  });
});
