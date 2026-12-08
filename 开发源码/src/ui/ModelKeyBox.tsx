import { useEffect, useState, useRef } from "react";
import {
  loadModelSettings,
  requestModelCheck,
  saveModelSettings,
  type ModelSettings,
} from "../server/client";

export function ModelKeyBox() {
  const [value, setValue] = useState<ModelSettings>({
    baseUrl: "",
    apiKey: "",
    name: "",
  });
  const [note, setNote] = useState("");
  const [tone, setTone] = useState<"idle" | "checking" | "ok" | "error">(
    "idle",
  );
  const checkEpoch = useRef(0);
  const addressInput = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      checkEpoch.current++;
    },
    [],
  );
  useEffect(() => {
    setValue(loadModelSettings());
  }, []);
  function update(next: ModelSettings) {
    checkEpoch.current++;
    setValue(next);
    saveModelSettings(next);
    setTone("idle");
    setNote("");
  }
  async function check() {
    if (!addressInput.current?.reportValidity()) return;
    const epoch = ++checkEpoch.current;
    setTone("checking");
    setNote("正在检查接口，不会发送方案或假设。");
    const result = await requestModelCheck(value);
    if (epoch !== checkEpoch.current) return;
    if (result.ok) {
      setTone("ok");
      setNote(
        result.model ? `接口已接通，模型名 ${result.model}。` : "接口已接通。",
      );
      return;
    }
    setTone("error");
    setNote(result.error);
  }
  const filled = value.apiKey.trim().length > 0;
  return (
    <fieldset className="model-key">
      <legend>模型接口</legend>
      <p className="model-key-status">
        {filled
          ? "密钥仅留在本次页面会话，刷新后需重填"
          : "可选。不填时只使用本地规则"}
      </p>
      <div className="model-key-fields">
        <label>
          接口地址
          <input
            ref={addressInput}
            type="url"
            onInvalid={(e) =>
              e.currentTarget.setAttribute("aria-invalid", "true")
            }
            value={value.baseUrl}
            placeholder="https://api.openai.com/v1"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              event.target.setAttribute("aria-invalid", "false");
              update({ ...value, baseUrl: event.target.value });
            }}
          />
        </label>
        <label>
          密钥
          <input
            type="password"
            value={value.apiKey}
            placeholder="使用时自己填入"
            autoComplete="off"
            onChange={(event) =>
              update({ ...value, apiKey: event.target.value })
            }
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
        <p
          className={
            tone === "error" ? "is-error" : tone === "ok" ? "is-ok" : ""
          }
          role={tone === "error" ? "alert" : undefined}
        >
          {note ||
            "使用模型会将选定原文与密钥经本机服务发送到你配置的接口。检查连接不含方案原文。密钥不写入浏览器存储。"}
        </p>
        <button
          type="button"
          className="button white"
          onClick={() => update({ baseUrl: "", apiKey: "", name: "" })}
        >
          清除本次配置
        </button>
        <button
          type="button"
          className="button white"
          onClick={() => void check()}
          disabled={tone === "checking"}
        >
          检查连接
        </button>
      </div>
    </fieldset>
  );
}
