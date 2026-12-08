export class ModelUnavailable extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function firstEnv(names: string[]) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

export interface ModelCredentials {
  baseUrl?: string;
  apiKey?: string;
  name?: string;
}

export function modelStatus() {
  const resolved = resolveModel();
  return {
    configured: resolved.key.length > 0,
    base: resolved.base,
    model: resolved.model,
  };
}

function bounded(value: string | undefined, limit: number, message: string) {
  const text = value?.trim() ?? "";
  if (text.length > limit) throw new ModelUnavailable(400, message);
  return text;
}

function resolveModel(credentials?: ModelCredentials) {
  const key =
    bounded(credentials?.apiKey, 400, "密钥过长。") ||
    firstEnv(["LABCLARITY_MODEL_API_KEY", "LLM_API_KEY", "OPENAI_API_KEY"]);
  const model =
    bounded(credentials?.name, 80, "模型名过长。") ||
    firstEnv(["LABCLARITY_MODEL_NAME", "LLM_MODEL", "OPENAI_MODEL"]) ||
    "gpt-4o-mini";
  const rawBase = (
    bounded(credentials?.baseUrl, 200, "接口地址过长。") ||
    firstEnv([
      "LABCLARITY_MODEL_BASE_URL",
      "LLM_BASE_URL",
      "OPENAI_BASE_URL",
    ]) ||
    "https://api.openai.com/v1"
  ).replace(/\/$/, "");
  let base = rawBase;
  try {
    const url = new URL(rawBase);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new ModelUnavailable(
        400,
        "模型接口地址需要以 http:// 或 https:// 开头。",
      );
    }
    if (url.username || url.password)
      throw new ModelUnavailable(400, "接口地址不能包含登录凭据。");
    if (
      url.protocol === "http:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
      throw new ModelUnavailable(
        400,
        "远程模型接口必须使用 HTTPS；本机模型可用 HTTP。",
      );
    base = (url.origin + url.pathname).replace(/\/$/, "");
  } catch (error) {
    if (error instanceof ModelUnavailable) throw error;
    throw new ModelUnavailable(
      400,
      "模型接口地址需要以 http:// 或 https:// 开头。",
    );
  }
  if (key && base.includes(key)) base = new URL(base).origin;
  return { key, base, model };
}

function httpFailure(status: number) {
  if (status === 401 || status === 403)
    return new ModelUnavailable(401, "密钥未被这个接口接受。");
  if (status === 404)
    return new ModelUnavailable(
      404,
      "这个地址没有找到对话接口。请核对是否以 /v1 结尾。",
    );
  if (status === 429)
    return new ModelUnavailable(429, "接口暂时拒绝了请求，请稍后再试。");
  return new ModelUnavailable(
    502,
    "模型接口没有返回可用结果，没有采用它的输出。",
  );
}

function connectionFailure(error: unknown) {
  if (error instanceof ModelUnavailable) return error;
  const name = error instanceof Error ? error.name : "";
  if (name === "TimeoutError" || name === "AbortError") {
    return new ModelUnavailable(504, "接口没有在时限内响应。");
  }
  return new ModelUnavailable(502, "模型接口没有连上。");
}

export function parseModelJson(content: string): unknown {
  const trimmed = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "")
    .trim();
  return JSON.parse(trimmed);
}

async function chat(
  status: { key: string; base: string; model: string },
  withFormat: boolean,
  system: string,
  user: string,
) {
  const body: Record<string, unknown> = {
    model: status.model,
    temperature: 0,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  if (withFormat) body.response_format = { type: "json_object" };
  return fetch(status.base + "/chat/completions", {
    method: "POST",
    redirect: "error",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + status.key,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
}

const MISSING_KEY =
  "请先在页面上填写你自己的模型密钥。密钥只随这次请求发给本机服务，不会写进项目。上传 PDF 不需要模型。";

function requireKey(credentials?: ModelCredentials) {
  const status = resolveModel(credentials);
  if (!status.key) throw new ModelUnavailable(503, MISSING_KEY);
  return status;
}

export async function probeModel(credentials?: ModelCredentials) {
  const status = requireKey(credentials);
  let response: Response;
  try {
    response = await fetch(status.base + "/chat/completions", {
      method: "POST",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + status.key,
      },
      body: JSON.stringify({
        model: status.model,
        temperature: 0,
        messages: [{ role: "user", content: "只回复 ok" }],
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    throw connectionFailure(error);
  }
  if (!response.ok) throw httpFailure(response.status);
  return { ok: true, model: status.model, base: status.base };
}

export async function completeJson(
  system: string,
  user: string,
  credentials?: ModelCredentials,
) {
  const status = requireKey(credentials);
  try {
    let response = await chat(status, true, system, user);
    if (response.status === 400)
      response = await chat(status, false, system, user);
    if (!response.ok) throw httpFailure(response.status);
    const payload = (await response.json()) as {
      choices?: { message?: { content?: unknown } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new ModelUnavailable(502, "模型没有返回文字，没有采用它的输出。");
    }
    return parseModelJson(content);
  } catch (error) {
    if (error instanceof ModelUnavailable) throw error;
    if (error instanceof SyntaxError) {
      throw new ModelUnavailable(
        502,
        "模型返回的不是可读取的结构，没有采用它的输出。",
      );
    }
    throw connectionFailure(error);
  }
}
