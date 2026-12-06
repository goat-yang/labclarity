import { describe, it, expect } from "vitest";
import {
  auditPlan,
  EMPTY_FACTS,
  prefillDetail,
  prefillPlan,
  AUDIT_EXAMPLE,
} from "./plan-audit";
const rule = (facts: Partial<typeof EMPTY_FACTS>, id: string) =>
  auditPlan({ ...EMPTY_FACTS, ...facts }).find((r) => r.id === id)!;
describe("自定义实验方案的有限规则自检", () => {
  it("识别中文五只与两组，缺少每组数量时不直接判数量不足", () => {
    const f = prefillPlan(AUDIT_EXAMPLE);
    expect(f.total).toBe("5");
    expect(f.groups).toBe("2");
    expect(rule(f, "C2").status).toBe("unknown");
    expect(rule(f, "C3").status).toBe("unknown");
  });
  it("否定的设置不能被当作存在对照", () => {
    expect(prefillPlan("未设置对照组，未采用盲法").control).toBe("no");
    expect(prefillPlan("未设置对照组，未采用盲法").blind).toBe("no");
    expect(prefillPlan("设置对照组，采用盲法").control).toBe("yes");
  });
  it("缺少描述保持未知，不能凭空填入通过", () => {
    const f = prefillPlan("培养细胞并测量结果");
    expect(f.random).toBe("unknown");
    expect(f.control).toBe("unknown");
    expect(auditPlan(f).some((r) => r.status === "defect")).toBe(false);
  });
  it("总量与分配数矛盾会阻断，修改为一致分配后重新通过", () => {
    const f = {
      scope: "animal" as const,
      groups: "2",
      total: "5",
      perGroup: "3",
    };
    expect(rule(f, "C2").status).toBe("defect");
    expect(rule({ ...f, total: "6" }, "C2").status).toBe("pass");
  });
  it("只填依据不会假装执行了功效计算", () => {
    expect(rule({ basis: "已完成统计功效分析，参数见附件" }, "C3").status).toBe(
      "risk",
    );
  });
  it("同样五只动物不能在不同情景下一律判不足", () => {
    expect(
      rule({ scope: "animal", total: "5", groups: "1", perGroup: "5" }, "C2")
        .status,
    ).toBe("pass");
    expect(
      rule({ scope: "animal", total: "5", groups: "6" }, "C2").status,
    ).toBe("defect");
  });
  it("mRNA不能支撑磷酸化，收窄到转录后标签匹配", () => {
    expect(rule({ readout: "mrna", claim: "phospho" }, "C7").status).toBe(
      "defect",
    );
    expect(rule({ readout: "mrna", claim: "mrna" }, "C7").status).toBe("pass");
  });
  it("基因干预未知时不默认效率通过，不适用时不强迫验证", () => {
    expect(rule({}, "C6").status).toBe("unknown");
    expect(rule({ genetic: "yes", efficiency: "no" }, "C6").status).toBe(
      "defect",
    );
    expect(rule({ genetic: "no" }, "C6").status).toBe("pass");
  });
  it("预填保留触发它的原文片段", () => {
    const detail = prefillDetail(AUDIT_EXAMPLE);
    expect(detail.quotes.total).toContain("五只");
    expect(detail.quotes.groups).toContain("两组");
    expect(detail.quotes.control).toContain("未设置对照组");
  });
  it("不等额分组不套用等额公式", () => {
    const f = prefillPlan(
      "使用 12 只小鼠，分为两组。实验组 8 只，对照组 4 只，各组数量不等。",
    );
    expect(f.allocation).toBe("unequal");
    expect(f.groupCounts).toContain("8");
    expect(rule(f, "C2").status).not.toBe("defect");
  });
  it("没写性别和周龄时保持待确认", () => {
    const animal = prefillPlan("使用五只小鼠，分为两组。");
    expect(rule(animal, "C9").status).toBe("unknown");
    const stated = prefillPlan("使用 8 只雄性小鼠，8 周龄，分为两组。");
    expect(stated.sex).toBe("male");
    expect(stated.age).toBe("8");
    expect(rule(stated, "C9").status).toBe("pass");
    expect(auditPlan(prefillPlan("培养细胞并测量结果")).some((item) => item.id === "C9")).toBe(
      false,
    );
  });
  it("补链草稿里的读出层级会预填，不会当成已经做完实验", () => {
    const f = prefillPlan("补链实验草稿。读出层级：蛋白磷酸化。结论层级：蛋白磷酸化。对照：待确认。");
    expect(f.readout).toBe("phospho");
    expect(f.claim).toBe("phospho");
    expect(f.control).toBe("unknown");
  });
  it("读出层级里的细胞表型不会把体系预填成细胞实验", () => {
    const f = prefillPlan("补链实验草稿。读出层级：细胞表型。结论层级：细胞表型。对照：待确认。");
    expect(f.readout).toBe("phenotype");
    expect(f.claim).toBe("phenotype");
    expect(f.scope).toBe("other");
  });
  it("基线与干预后终点的判断依赖用户确认", () => {
    expect(rule({ timing: "unknown" }, "C5").status).toBe("unknown");
    expect(rule({ timing: "no" }, "C5").status).toBe("defect");
    expect(rule({ timing: "yes" }, "C5").status).toBe("pass");
  });
});
