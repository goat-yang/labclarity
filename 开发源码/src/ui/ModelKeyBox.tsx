import { useEffect, useState } from "react";
import { loadModelSettings, requestModelCheck, saveModelSettings, type ModelSettings } from "../server/client";

export function ModelKeyBox() {
  const [value, setValue] = useState<ModelSettings>({ baseUrl: "", apiKey: "", name: "" });
  const [note, setNote] = useState("");
  const [tone, setTone] = useState<"idle" | "checking" | "ok" | "error">("idle");
  useEffect(() => {
    setValue(loadModelSettings());
  }, []);
  function update(next: ModelSettings) {
    setValue(next);
    saveModelSettings(next);
    setTone("idle");
    setNote("");
  }
  async function check() {
    setTone("checking");
    setNote("正在检查接口，不会发送方案或假设。");
    const result = await requestModelCheck(value);
    if (result.ok) {
      setTone("ok");
      setNote(result.model ? `接口已接通，模型名 ${result.model}。` : "接口已接通。");
      return;
    }
    setTone("error");
    setNote(result.error);
  }
  const filled = value.apiKey.trim().length > 0;
  return (
    <fieldset className="model-key">
      <legend>模型接口</legend>
      <p className="model-key-status">{filled ? "密钥已保存在这台浏览器" : "可选。不填时只使用本地规则"}</p>
      <div className="model-key-fields">
        <label>
          接口地址
          <input
            value={value.baseUrl}
            placeholder="https://api.openai.com/v1"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => update({ ...value, baseUrl: event.target.value })}
          />
        </label>
        <label>
          密钥
          <input
            type="password"
            value={value.apiKey}
            placeholder="使用时自己填入"
            autoComplete="off"
            onChange={(event) => update({ ...value, apiKey: event.target.value })}
          />
        </label>
        <label>
          模型名
          <input
            value={value.name}
            placeholder="gpt-4o-mini"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => update({ ...value, name: event.target.value })}
          />
        </label>
      </div>
      <div className="model-key-foot">
        <p className={tone === "error" ? "is-error" : tone === "ok" ? "is-ok" : ""} role={tone === "error" ? "alert" : undefined}>
          {note || "密钥只在检查连接或使用模型时发给本机服务，不会写进项目文件。"}
        </p>
        <button type="button" className="button white" onClick={() => void check()} disabled={tone === "checking"}>
          检查连接
        </button>
      </div>
    </fieldset>
  );
}
