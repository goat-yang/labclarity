import { describe, expect, it } from "vitest";
import { REASON_CASES, paperCatalog } from "../domain/demo-cases";
import { AUDIT_EXAMPLE, auditPlan, prefillPlan } from "../domain/plan-audit";
import { handleApi } from "./handle";

describe("本地规则服务", () => {
  it("健康检查说明没有检索；未配置密钥时不宣称模型已接通", async () => {
    const result = await handleApi("GET", "/api/health", null);
    expect(result.status).toBe(200);
    expect(result.body.retrieval).toBe(false);
    expect(result.body.pdf).toBe(true);
    expect(result.body.model).toBe(false);
  });

  it("五只小鼠的预填和自检与领域规则一致", async () => {
    const prefill = await handleApi("POST", "/api/plan/prefill", { text: AUDIT_EXAMPLE });
    expect(prefill.status).toBe(200);
    expect(prefill.body.facts).toEqual(prefillPlan(AUDIT_EXAMPLE));
    const facts = {
      ...prefillPlan(AUDIT_EXAMPLE),
      perGroup: "3",
      claim: "phospho" as const,
    };
    const audit = await handleApi("POST", "/api/plan/audit", { facts });
    expect(audit.status).toBe(200);
    expect(audit.body.issues).toEqual(auditPlan(facts));
  });

  it("写不进剧本的假设每条边都是空的", async () => {
    const result = await handleApi("POST", "/api/reason/draft", {
      text: "敲低某个激酶，通过减少底物磷酸化，从而降低细胞增殖。",
    });
    const item = result.body.case as { id: string; states: string[]; edges: unknown[][] };
    expect(result.body.source).toBe("custom");
    expect(item.id).toBe("custom");
    expect(item.states).toEqual(["missing", "missing"]);
    expect(item.edges).toEqual([[], []]);
  });

  it("已核对剧本仍返回剧本，不会拆成全缺失的链", async () => {
    const result = await handleApi("POST", "/api/reason/draft", { text: REASON_CASES[0].input });
    expect(result.body.source).toBe("preset");
    expect(result.body.case).toBe(REASON_CASES[0]);
  });

  it("目录外的论文和预设剧本都不能改写颜色", async () => {
    const custom = await handleApi("POST", "/api/reason/draft", {
      text: "敲低某个激酶，通过减少底物磷酸化，从而降低细胞增殖。",
    });
    const invented = await handleApi("POST", "/api/reason/assign", {
      item: custom.body.case,
      edge: 0,
      source: "某作者，某期刊，2099",
      title: "一篇不在目录里的论文",
      kind: "direct",
    });
    expect(invented.status).toBe(400);
    expect(invented.body.case).toBeUndefined();
    const preset = await handleApi("POST", "/api/reason/assign", {
      item: REASON_CASES[0],
      edge: 0,
      source: paperCatalog()[0].source,
      title: paperCatalog()[0].title,
      kind: "direct",
    });
    expect(preset.status).toBe(400);
  });

  it("指定目录论文后按证据类型重算，并允许再指定一次", async () => {
    const custom = await handleApi("POST", "/api/reason/draft", {
      text: "敲低某个激酶，通过减少底物磷酸化，从而降低细胞增殖。",
    });
    const paper = paperCatalog()[0];
    const first = await handleApi("POST", "/api/reason/assign", {
      item: custom.body.case,
      edge: 0,
      source: paper.source,
      title: paper.title,
      kind: "indirect",
    });
    const item = first.body.case as { states: string[]; edges: { summary: string }[][] };
    expect(first.status).toBe(200);
    expect(item.states[0]).toBe("indirect");
    expect(item.edges[0][0].summary).toContain("系统没有判断这篇论文是不是在研究当前两个节点");
    const second = await handleApi("POST", "/api/reason/assign", {
      item: first.body.case,
      edge: 1,
      source: paper.source,
      title: paper.title,
      kind: "missing",
    });
    expect((second.body.case as { states: string[] }).states).toEqual(["indirect", "missing"]);
  });

  it("过短原文、未知路径和不对的方法会被拒绝", async () => {
    expect((await handleApi("POST", "/api/plan/prefill", { text: "太短" })).status).toBe(400);
    expect((await handleApi("GET", "/api/plan/audit", {})).status).toBe(405);
    expect((await handleApi("POST", "/api/unknown", {})).status).toBe(404);
    expect((await handleApi("GET", "/api/unknown", {})).status).toBe(404);
  });

  it("连接检查不回显密钥，失败原因按接口状态说明", async () => {
    const missing = await handleApi("POST", "/api/model/check", { model: { apiKey: "" } });
    expect(missing.status).toBe(503);
    expect(JSON.stringify(missing.body)).not.toMatch(/sk-/);

    const original = globalThis.fetch;
    let called = false;
    try {
      globalThis.fetch = async () => {
        called = true;
        return new Response("no", { status: 401 });
      };
      const tooLong = await handleApi("POST", "/api/model/check", {
        model: { apiKey: "k".repeat(401), baseUrl: "https://example.com/v1" },
      });
      expect(tooLong.status).toBe(400);
      expect(called).toBe(false);

      const rejected = await handleApi("POST", "/api/model/check", {
        model: { apiKey: "sk-test-key-not-real", baseUrl: "https://example.com/v1", name: "demo" },
      });
      expect(rejected.status).toBe(401);
      expect(rejected.body.error).toBe("密钥未被这个接口接受。");
      expect(JSON.stringify(rejected.body)).not.toContain("sk-test");

      globalThis.fetch = async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
      const ready = await handleApi("POST", "/api/model/check", {
        model: { apiKey: "sk-test-key-not-real", baseUrl: "https://example.com/v1?token=sk-test-key-not-real", name: "demo" },
      });
      expect(ready.status).toBe(200);
      expect(ready.body).toMatchObject({ ok: true, model: "demo" });
      expect(JSON.stringify(ready.body)).not.toContain("sk-test");
      expect(String(ready.body.base)).not.toContain("token");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("没有密钥时模型读取会拒绝，已核对剧本不调用模型", async () => {
    const missing = await handleApi("POST", "/api/plan/read", { text: AUDIT_EXAMPLE });
    expect(missing.status).toBe(503);
    const preset = await handleApi("POST", "/api/reason/read", { text: REASON_CASES[0].input });
    expect(preset.status).toBe(200);
    expect(preset.body.source).toBe("preset");
    expect(preset.body.case).toBe(REASON_CASES[0]);
  });
});
