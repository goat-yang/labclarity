import { describe, it, expect, vi, afterEach } from "vitest";
import {
  loadModelSettings,
  saveModelSettings,
  clearModelSettings,
} from "./client";
import { groundPlan } from "./ground";
import { probeModel } from "./model";
afterEach(() => {
  vi.unstubAllGlobals();
  clearModelSettings();
});
describe("独立迭代：密钥与模型结果约束", () => {
  it("会话密钥不读写持久存储，旧密钥被移除", () => {
    const removeItem = vi.fn(),
      setItem = vi.fn(),
      getItem = vi.fn(() => JSON.stringify({ apiKey: "old-test-secret" }));
    vi.stubGlobal("localStorage", { removeItem, setItem, getItem });
    saveModelSettings({ apiKey: "test-session-only", baseUrl: "", name: "" });
    expect(loadModelSettings().apiKey).toBe("test-session-only");
    expect(setItem).not.toHaveBeenCalled();
    expect(getItem).not.toHaveBeenCalled();
    expect(removeItem).toHaveBeenCalledWith("labclarity-model-v1");
    clearModelSettings();
    expect(loadModelSettings().apiKey).toBe("");
  });
  it("引用十只动物不能证明总数为1，也不能证明分为10组", () => {
    const source = "总共10只小鼠。";
    const result = groundPlan(source, {
      total: "1",
      groups: "10",
      quotes: { total: source, groups: source },
    });
    expect(result.accepted).not.toContain("total");
    expect(result.accepted).not.toContain("groups");
    expect(result.facts.total).toBe("10");
  });
  it("远程明文HTTP与带密码地址在发送前被拒绝", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(
      probeModel({ apiKey: "test", baseUrl: "http://example.com/v1" }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      probeModel({
        apiKey: "test",
        baseUrl: "https://user:pass@example.com/v1",
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("认证请求禁止自动重定向", async () => {
    const fetch = vi.fn(
      async (_url: unknown, _init?: RequestInit) =>
        new Response("{}", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetch);
    await probeModel({ apiKey: "test", baseUrl: "https://example.com/v1" });
    expect(fetch.mock.calls[0][1]).toMatchObject({ redirect: "error" });
  });
});
