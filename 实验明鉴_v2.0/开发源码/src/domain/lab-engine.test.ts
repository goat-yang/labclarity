import { describe, expect, it } from "vitest";
import { matchLab, resolveLab, reviewLab } from "./lab-engine";
import { LAB_SCRIPTS } from "./lab-scripts";

const pass = LAB_SCRIPTS[0];
const fatal = LAB_SCRIPTS[1];
const claim = LAB_SCRIPTS[2];

describe("实验方案校验", () => {
  it("完整方案只提示盲法，不挡住结论", () => {
    const review = reviewLab(pass);
    expect(review.verdictLabel).toBe("方案可执行");
    expect(review.allowsClaim).toBe(true);
    expect(review.fatals).toHaveLength(0);
    expect(review.risks.map((rule) => rule.id)).toEqual(["R6"]);
    expect(review.risks[0].suggestion).toContain("盲法");
    expect(review.gaps).toHaveLength(0);
    expect(review.rules.filter((rule) => rule.status === "pass")).toHaveLength(5);
  });

  it("缺对照和敲除效率时给出两项致命缺陷", () => {
    const review = reviewLab(fatal);
    expect(review.verdict).toBe("blocked");
    expect(review.allowsClaim).toBe(false);
    expect(review.fatals.map((rule) => rule.id)).toEqual(["R1", "R4"]);
    expect(review.headline).not.toContain("能够支撑该结论");
    expect(review.gaps[0]).toMatchObject({ fromName: "转染", toName: "测增殖" });
    expect(review.gaps[0].note).toContain("敲除效率");
    expect(review.fatals[0].suggestion).toContain("回补");
    expect(review.fatals[1].suggestion).toContain("70%");
  });

  it("mRNA 撑不起磷酸化和转移", () => {
    const review = reviewLab(claim);
    expect(review.fatals.map((rule) => rule.id)).toEqual(["R3"]);
    expect(review.risks.map((rule) => rule.id)).toEqual(["R2", "R5"]);
    expect(review.allowsClaim).toBe(false);
    expect(review.rules.find((rule) => rule.id === "R1")?.status).toBe("pass");
    expect(review.rules.find((rule) => rule.id === "R4")?.status).toBe("pass");
    expect(review.gaps[0].toName).toBe("声称的结论");
    expect(review.fatals[0].finding).toContain("mRNA");
    expect(review.fatals[0].finding).toContain("磷酸化");
  });

  it("同一份方案两次得到同一组规则", () => {
    const first = reviewLab(pass).rules.map((rule) => [rule.id, rule.status, rule.severity]);
    const second = reviewLab(pass).rules.map((rule) => [rule.id, rule.status, rule.severity]);
    expect(second).toEqual(first);
  });

  it("对不上的文字不会编出检查结果", () => {
    expect(matchLab("")).toBeNull();
    expect(matchLab("做一个从未写过的实验")).toBeNull();
    expect(resolveLab("无关文本", "lab-fatal")?.id).toBe("lab-fatal");
    expect(matchLab(claim.planText)?.id).toBe("lab-claim");
  });
});
