import { useEffect, useState, useRef } from "react";
import {
  EMPTY_FACTS,
  AUDIT_EXAMPLE,
  alternatives,
  confirmedSummary,
  type AuditFacts,
  type AuditIssue,
  type Answer,
} from "../domain/plan-audit";
import { AUDIT_SEED_KEY } from "../domain/demo-cases";
import {
  loadModelSettings,
  requestAudit,
  requestPdf,
  requestPlanModel,
  requestPrefill,
} from "../server/client";
import { ModelKeyBox } from "./ModelKeyBox";
import { exportReport } from "../domain/export-report";
import { Icon } from "./Icon";
const LABEL = {
  pass: "声明已核对",
  risk: "风险提示",
  defect: "设计矛盾",
  unknown: "待确认",
};
type AuditState = {
  text: string;
  facts: AuditFacts;
  quotes: Record<string, string>;
  stage: number;
  report: AuditIssue[];
  previous: AuditIssue[];
};
const EMPTY: AuditState = {
  text: "",
  facts: EMPTY_FACTS,
  quotes: {},
  stage: 0,
  report: [],
  previous: [],
};
const levels = [
  ["unknown", "待确认"],
  ["mrna", "mRNA / 转录表达"],
  ["protein", "蛋白表达"],
  ["phospho", "蛋白磷酸化"],
  ["phenotype", "细胞 / 动物表型"],
  ["metastasis", "迁移 / 转移读出"],
];
export function PlanAuditPage() {
  const [state, setState] = useState<AuditState>(() => {
      try {
        const x = JSON.parse(
          localStorage.getItem("labclarity-audit-v1") || "null",
        );
        return x &&
          typeof x.text === "string" &&
          x.facts &&
          Array.isArray(x.report)
          ? { ...EMPTY, ...x, facts: { ...EMPTY_FACTS, ...x.facts } }
          : EMPTY;
      } catch {
        return EMPTY;
      }
    }),
    [message, setMessage] = useState(""),
    [focusField, setFocusField] = useState("");
  const requestEpoch = useRef(0);
  const [pending, setPending] = useState("");
  const [pdfSource, setPdfSource] = useState<{
    name: string;
    pages?: number;
    truncated: boolean;
  } | null>(null);
  const offline = typeof location !== "undefined" && location.protocol === "file:";
  useEffect(
    () => () => {
      requestEpoch.current++;
    },
    [],
  );
  useEffect(() => {
    const seed = sessionStorage.getItem(AUDIT_SEED_KEY);
    if (!seed) return;
    sessionStorage.removeItem(AUDIT_SEED_KEY);
    setState({ ...EMPTY, text: seed });
    setMessage("已带入断链对应的补链草稿，请核对后再自检");
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("labclarity-audit-v1", JSON.stringify(state));
    } catch {}
  }, [state]);
  useEffect(() => {
    document.getElementById("audit-heading")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [state.stage]);
  useEffect(() => {
    if (state.stage === 1 && focusField) {
      const el = document.getElementById("audit-field-" + focusField);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
      setFocusField("");
    }
  }, [state.stage, focusField]);
  const patch = (v: Partial<AuditState>) => {
    if ("text" in v) {
      requestEpoch.current++;
      setPending("");
      setPdfSource(null);
    }
    setState((p) => ({ ...p, ...v }));
  };
  const fact = <K extends keyof AuditFacts>(key: K, value: AuditFacts[K]) =>
    patch({ facts: { ...state.facts, [key]: value } });
  const defects = state.report.filter((x) => x.status === "defect"),
    unknowns = state.report.filter((x) => x.status === "unknown"),
    risks = state.report.filter((x) => x.status === "risk");
  const changed = state.previous.filter(
    (p) =>
      p.status !== "pass" &&
      state.report.find((x) => x.id === p.id)?.status === "pass",
  );
  const paths = alternatives(state.facts);
  const reportText = `实验明鉴 生物实验方案自检报告\n${new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}\n原始方案：${state.text}\n核对后设计摘要：${confirmedSummary(state.facts)}\n设计矛盾 ${defects.length} 项；风险 ${risks.length} 项；待确认 ${unknowns.length} 项\n${state.report.map((r) => `${r.id} ${r.name} [${LABEL[r.status]}]\n定位：${r.location}\n${r.finding}\n建议：${r.suggestion}`).join("\n\n")}\n\n${paths.map((p) => p.title + "\n" + p.text).join("\n\n")}\n结论：本工具基于用户确认的信息执行有限规则检查，不验证科研结论、不计算统计功效。`;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("已复制");
    } catch {
      setMessage("浏览器限制复制，请手动选中文本或导出报告");
    }
  }
  async function run() {
    if (pending) return;
    const epoch = ++requestEpoch.current;
    setPending("正在根据已确认的信息执行自检");
    const report = await requestAudit(state.facts);
    if (epoch !== requestEpoch.current) return;
    setPending("");
    patch({ stage: 2, previous: state.report, report });
    setMessage("自检已更新；报告依据本次确认信息生成");
  }
  const yn = (
    key: "control" | "timing" | "genetic" | "efficiency" | "random" | "blind",
    title: string,
    hint: string,
  ) => (
    <label>
      {title}
      <select
        id={"audit-field-" + key}
        value={state.facts[key]}
        onChange={(e) => fact(key, e.target.value as Answer)}
      >
        <option value="unknown">待确认 / 未说明</option>
        <option value="yes">是，已明确</option>
        <option value="no">否，明确没有</option>
      </select>
      <small>{hint}</small>
      {cite(key)}
    </label>
  );
  const cite = (key: string) =>
    state.quotes[key] ? <small>原文：{state.quotes[key]}</small> : null;
  const quantity = (
    key: "groups" | "total" | "perGroup" | "repeats",
    title: string,
  ) => (
    <label>
      {title}
      <input
        id={"audit-field-" + key}
        value={state.facts[key]}
        inputMode="numeric"
        pattern="[1-9][0-9]*"
        maxLength={6}
        placeholder="未明确可留空"
        onChange={(e) => fact(key, e.target.value)}
      />
      {cite(key)}
    </label>
  );
  return (
    <div className="audit-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">LABCLARITY · WET LAB DESIGN CHECK</p>
          <h1 id="audit-heading" tabIndex={-1}>
            生物实验方案自检
          </h1>
          <p>先核对方案信息，再定位设计矛盾与缺口，把修改带回下一轮检查。</p>
        </div>
        <span className="badge direct">本地规则检查 · 无需联网</span>
      </header>
      <nav className="stepper" aria-label="方案自检步骤">
        {["输入实验方案", "核对关键信息", "问题与改进方向"].map((s, i) => (
          <button
            key={s}
            className={i === state.stage ? "current" : ""}
            disabled={i > state.stage || Boolean(pending)}
            onClick={() => patch({ stage: i })}
            aria-current={i === state.stage ? "step" : undefined}
          >
            <span>{i + 1}</span>
            {s}
          </button>
        ))}
      </nav>
      {state.stage === 0 && (
        <div className="audit-start-guide" aria-label="开始前了解操作顺序">
          <div><span>01</span><b>导入实验方案</b><p>粘贴原文，或选择带文字层的 PDF。</p></div>
          <div><span>02</span><b>逐项核对设计</b><p>检查原文摘句，保留尚不明确的信息。</p></div>
          <div><span>03</span><b>带着建议再检查</b><p>定位缺口、修改方案、导出讨论稿。</p></div>
        </div>
      )}
      <div className="audit-feedback" role="status" aria-live="polite" aria-atomic="true">
        {pending || message || "从示例开始，或直接输入你的实验方案。"}
        {pending && (
          <button type="button" className="text-button" onClick={() => {
            requestEpoch.current++;
            setPending("");
            setMessage("已停止等待，后续返回结果不会写入当前方案。已发送的请求仍可能由服务端继续处理。");
          }}>停止等待</button>
        )}
      </div>
      {state.stage === 0 && (
        <section className="panel">
          <h2>从一份实际方案开始</h2>
          <p className="subtext">
            可以粘贴文字，也可以上传带文字层的
            PDF。规则预填不调用模型。模型只保留能在原文里对上的摘句，对不上的保持待确认。
          </p>
          <form
            aria-busy={Boolean(pending)}
            onSubmit={(e) => {
              e.preventDefault();
              if (pending) return;
              const epoch = ++requestEpoch.current;
              setPending("正在按规则提取方案信息");
              void requestPrefill(state.text).then((detail) => {
                if (epoch !== requestEpoch.current) return;
                setPending("");
                patch({ facts: detail.facts, quotes: detail.quotes, stage: 1 });
                setMessage("预填完成，请逐项核对；未识别内容保持待确认");
              });
            }}
          >
            <label htmlFor="audit-text">实验方案原文（必填）</label>
            <textarea
              id="audit-text"
              aria-describedby="audit-text-help"
              required
              minLength={10}
              maxLength={12000}
              value={state.text}
              onChange={(e) => patch({ text: e.target.value })}
              rows={9}
              placeholder="粘贴实验分组、样本数量、干预、检测步骤和拟得结论。至少 10 个字。"
            />
            <div className="input-meta">
              <span>草稿自动保存在当前浏览器</span>
              <span>{state.text.length} / 12000</span>
            </div>
            <p className="subtext" id="audit-text-help">
              至少 10 个字。PDF 限 8 MB、40 页；原文最多 12000 字，不支持扫描件 OCR。{" "}
              {offline
                ? "当前为单文件规则模式。PDF 和模型功能需要在本机服务版中打开；粘贴文字自检不受影响。"
                : "PDF 文字提取在本机完成。点击用模型读取后，原文才会发给配置的模型接口。"}
            </p>
            {pdfSource && (
              <div className={"audit-pdf-source" + (pdfSource.truncated ? " truncated" : "")}>
                <Icon name="file" size={22} />
                <div><b>{pdfSource.name}</b><p>{pdfSource.pages ? `${pdfSource.pages} 页 · ` : ""}已导入 {state.text.length} 字{pdfSource.truncated ? " · 内容已截断，请核对遗漏页面后再检查" : " · 保留页码标记，方便回查原文"}</p></div>
              </div>
            )}
            <div className="bottom-actions">
              <input
                id="audit-pdf"
                type="file"
                accept="application/pdf,.pdf"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  if (pending) return;
                  setMessage("正在提取 PDF 文字");
                  setPending("正在提取 PDF 文字，请保留当前页面");
                  const epoch = ++requestEpoch.current;
                  void requestPdf(file).then((result) => {
                    if (epoch !== requestEpoch.current) return;
                    setPending("");
                    if (!result.ok) {
                      setMessage(result.error);
                      return;
                    }
                    patch({ text: result.text });
                    setPdfSource({ name: file.name, pages: result.pages, truncated: result.truncated });
                    setMessage(
                      result.truncated
                        ? "PDF 文字较长，已保留前 12000 字。请再核对后继续。"
                        : "已提取 PDF 文字。可以按规则预填，也可以用模型读取。",
                    );
                  });
                }}
              />
              <button
                type="button"
                className="button white"
                disabled={offline || Boolean(pending)}
                title={offline ? "请通过本机服务版使用 PDF 上传" : "选择带文字层的 PDF"}
                onClick={() => document.getElementById("audit-pdf")?.click()}
              >
                上传 PDF
              </button>
              <button
                type="button"
                className="button white"
                disabled={Boolean(pending)}
                onClick={() => {
                  patch({ text: AUDIT_EXAMPLE });
                  setMessage("已填入五只小鼠示例，可修改后继续");
                }}
              >
                填入“五只小鼠”问题示例
              </button>
              <button
                type="button"
                className="button white"
                disabled={offline || Boolean(pending)}
                title={offline ? "请通过本机服务版使用模型接口" : "先在可选配置中填写接口"}
                onClick={() => {
                  if (state.text.trim().length < 10) {
                    setMessage("方案原文至少需要 10 个字");
                    return;
                  }
                  if (
                    !window.confirm(
                      "将把当前方案原文经本机服务发送给所配置的模型接口。确认你有权发送这些内容后继续？",
                    )
                  )
                    return;
                  const epoch = ++requestEpoch.current;
                  setPending("正在用模型读取原文，未确认的信息不会自动视为通过");
                  setMessage("正在用模型读取原文");
                  void requestPlanModel(state.text, loadModelSettings()).then(
                    (result) => {
                      if (epoch !== requestEpoch.current) return;
                      setPending("");
                      if ("facts" in result && result.facts && result.quotes) {
                        patch({
                          facts: result.facts,
                          quotes: result.quotes,
                          stage: 1,
                        });
                        setMessage(result.note);
                        return;
                      }
                      setMessage(
                        "error" in result
                          ? result.error
                          : "模型没有返回可用结果",
                      );
                    },
                  );
                }}
              >
                用模型读取
              </button>
              <button className="button primary" type="submit" disabled={Boolean(pending)}>
                按规则提取，核对信息
              </button>
            </div>
          </form>
          <details className="audit-model-options">
            <summary>可选：配置模型辅助读取</summary>
            <p className="subtext">规则自检可直接使用。需要模型时再展开填写接口。</p>
            <ModelKeyBox />
          </details>
          <div className="notice">
            <Icon name="help" size={18} />
            只检查已确认的信息。没有足够统计依据时，输出“待确认”，不直接判定动物数够不够。
          </div>
        </section>
      )}
      {state.stage === 1 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <section className="panel">
            <h2>先确认工具读到了什么</h2>
            <p className="subtext">
              下列字段会直接决定判定。原文未明确、未被识别或不确定的信息请保持“待确认”。
            </p>
            <details className="audit-original">
              <summary>查看原始方案</summary>
              <p>{state.text}</p>
            </details>
            <fieldset disabled={Boolean(pending)}>
              <legend>实验体系与样本分配</legend>
              <div className="audit-fields">
                <label>
                  实验体系
                  <select
                    value={state.facts.scope}
                    onChange={(e) =>
                      fact("scope", e.target.value as AuditFacts["scope"])
                    }
                  >
                    <option value="other">待确认 / 其他</option>
                    <option value="animal">动物实验</option>
                    <option value="cell">细胞实验</option>
                  </select>
                </label>
                {quantity("groups", "分组数量")}
                {quantity("total", "动物总数（只，仅动物实验）")}
                {quantity("perGroup", "每组动物数（只，等额分组）")}
                <label>
                  分组是否等额
                  <select
                    id="audit-field-allocation"
                    value={state.facts.allocation}
                    onChange={(e) =>
                      fact(
                        "allocation",
                        e.target.value as AuditFacts["allocation"],
                      )
                    }
                  >
                    <option value="unknown">待确认</option>
                    <option value="equal">等额</option>
                    <option value="unequal">不等额，需逐组列出</option>
                  </select>
                  {cite("allocation")}
                </label>
                <label>
                  不等额时的各组数量
                  <input
                    id="audit-field-groupCounts"
                    value={state.facts.groupCounts}
                    maxLength={200}
                    onChange={(e) => fact("groupCounts", e.target.value)}
                    placeholder="例如：实验组 8 只，对照组 4 只"
                  />
                </label>
                <label>
                  动物性别
                  <select
                    id="audit-field-sex"
                    value={state.facts.sex}
                    onChange={(e) =>
                      fact("sex", e.target.value as AuditFacts["sex"])
                    }
                  >
                    <option value="unknown">待确认 / 未说明</option>
                    <option value="male">雄性</option>
                    <option value="female">雌性</option>
                    <option value="both">雌雄都有</option>
                  </select>
                  {cite("sex")}
                </label>
                <label>
                  周龄
                  <input
                    id="audit-field-age"
                    value={state.facts.age}
                    inputMode="numeric"
                    maxLength={6}
                    onChange={(e) => fact("age", e.target.value)}
                    placeholder="未写明可留空"
                  />
                  {cite("age")}
                </label>
                <label>
                  独立实验单位
                  <input
                    id="audit-field-unit"
                    value={state.facts.unit}
                    maxLength={120}
                    onChange={(e) => fact("unit", e.target.value)}
                    placeholder="例如：单只动物、笼、独立细胞培养批次"
                  />
                </label>
                {quantity("repeats", "独立生物学重复次数")}
                <label>
                  主要终点
                  <input
                    value={state.facts.primary}
                    maxLength={150}
                    onChange={(e) => fact("primary", e.target.value)}
                    placeholder="例如：预定时间点的瘤体积"
                  />
                </label>
              </div>
              <label className="audit-wide">
                样本量决定依据
                <textarea
                  rows={3}
                  maxLength={2500}
                  id="audit-field-basis"
                  value={state.facts.basis}
                  onChange={(e) => fact("basis", e.target.value)}
                  placeholder="说明功效分析、预实验或其他决定依据及理由。输入了文字也不等于参数已被核验。"
                />
              </label>
            </fieldset>
            <fieldset disabled={Boolean(pending)}>
              <legend>对照、时序与干预有效性</legend>
              <div className="audit-fields">
                {yn(
                  "control",
                  "是否明确设置适用对照？",
                  "对照的具体类型应匹配研究问题。",
                )}
                {yn(
                  "timing",
                  "支持结论的终点检测是否在干预后？",
                  "基线测量不等同于干预后的终点读出。",
                )}
                {yn(
                  "genetic",
                  "是否涉及基因敲除或敲低？",
                  "选择否时，不执行基因效率检查。",
                )}
                {yn(
                  "efficiency",
                  "是否包含敲除或敲低效率验证？",
                  "不要把“计划敲除”直接当作已经验证有效。",
                )}
                {yn(
                  "random",
                  "是否明确采用随机分组？",
                  "如不适用，需在原方案中说明理由。",
                )}
                {yn(
                  "blind",
                  "是否明确安排盲法？",
                  "可包含检测、结局评估和统计分析阶段。",
                )}
              </div>
            </fieldset>
            <fieldset disabled={Boolean(pending)}>
              <legend>实际测量与拟得结论</legend>
              <div className="audit-fields">
                {(["readout", "claim"] as const).map((k, i) => (
                  <label key={k}>
                    {i ? "拟声称的结论层级" : "当前直接检测的最高相关层级"}
                    <select
                      id={"audit-field-" + k}
                      value={state.facts[k]}
                      onChange={(e) =>
                        fact(k, e.target.value as AuditFacts[typeof k])
                      }
                    >
                      {levels.map(([v, t]) => (
                        <option key={v} value={v}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p className="subtext">
                这里仅检查层级是否明显错位，不判断测量质量、通路特异性或因果关系已被证明。
              </p>
            </fieldset>
            <div className="bottom-actions">
              <button
                type="button"
                className="button white"
                disabled={Boolean(pending)}
                onClick={() => patch({ stage: 0 })}
              >
                返回原文
              </button>
              <button className="button primary" type="submit" disabled={Boolean(pending)}>
                确认信息，执行自检
              </button>
            </div>
          </section>
        </form>
      )}
      {state.stage === 2 && (
        <>
          <section
            className={
              "result-banner " + (defects.length ? "danger" : "caution")
            }
          >
            <Icon name={defects.length ? "warning" : "search"} size={32} />
            <div>
              <h2>
                {defects.length
                  ? "发现阻断当前设计解释的问题"
                  : unknowns.length
                    ? "仍有关键设计信息待确认"
                    : "完成有限规则自检，仍需科研复核"}
              </h2>
              <p>
                {defects.length} 项设计矛盾 · {risks.length} 项风险提示 ·{" "}
                {unknowns.length} 项待确认
              </p>
            </div>
          </section>
          {state.previous.length > 0 && (
            <div className="notice">
              相对上次，{changed.length}{" "}
              项已从问题或待确认变为“声明已核对”。判定变化来自本次表单修改，不代表实际实验已完成。
            </div>
          )}
          <section className="panel audit-summary">
            <h2>本次核对后的设计摘要</h2>
            <p className="subtext">
              修改会反映在此草稿中。请将核对后的内容落实到正式方案，再开展实验。
            </p>
            <pre>{confirmedSummary(state.facts)}</pre>
            <button
              className="text-button"
              onClick={() => copy(confirmedSummary(state.facts))}
            >
              复制修订草稿
            </button>
          </section>
          <div className="section-title">
            <h2>逐项定位与修改建议</h2>
            <div className="toolbar">
              <button className="button white" onClick={() => copy(reportText)}>
                复制报告
              </button>
              <button
                className="button primary"
                onClick={async () => {
                  try {
                    await exportReport("实验明鉴方案自检报告", reportText);
                    setMessage("Word 报告已导出");
                  } catch {
                    setMessage("导出失败，请复制报告");
                  }
                }}
              >
                <Icon name="download" size={17} />
                导出 Word
              </button>
            </div>
          </div>
          <div className="audit-results">
            {state.report.map((r) => (
              <article key={r.id} className={"panel audit-result " + r.status}>
                <div className="audit-result-head">
                  <h3>
                    {r.id} · {r.name}
                  </h3>
                  <span
                    className={
                      "badge " +
                      (r.status === "pass"
                        ? "direct"
                        : r.status === "defect"
                          ? "missing"
                          : "indirect")
                    }
                  >
                    {LABEL[r.status]}
                  </span>
                </div>
                <p>{r.finding}</p>
                <small>定位：{r.location}（按本次确认信息）</small>
                {r.status !== "pass" && (
                  <>
                    <div className="suggestion">
                      <b>建议补充</b>
                      <p>{r.suggestion}</p>
                    </div>
                    <button
                      className="text-button"
                      aria-label={"回到信息核对：" + r.name}
                      onClick={() => {
                        patch({ stage: 1 });
                        setFocusField(
                          (
                            {
                              C1: "control",
                              C2: "total",
                              C3: "basis",
                              C4: "unit",
                              C5: "timing",
                              C6: "efficiency",
                              C7: "claim",
                              C8: "random",
                              C9: "sex",
                            } as Record<string, string>
                          )[r.id],
                        );
                        setMessage("已定位到对应字段，修改后请再次自检");
                      }}
                    >
                      回到信息核对
                    </button>
                  </>
                )}
              </article>
            ))}
          </div>
          <div className="section-title">
            <h2>三条可考虑的改进方向</h2>
            <span>供研究者取舍，不自动修改原方案</span>
          </div>
          <div className="audit-paths">
            {paths.map((p) => (
              <article className="panel" key={p.title}>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
                <button className="text-button" onClick={() => copy(p.text)}>
                  <Icon name="copy" size={15} />
                  复制方向
                </button>
              </article>
            ))}
          </div>
          <div className="notice">
            <Icon name="help" size={18} />
            本工具是设计自检辅助，不替代统计功效分析、伦理审查或领域专家评估。待确认项不能视为通过。
          </div>
          <div className="bottom-actions">
            <button
              className="button white"
              onClick={() => patch({ stage: 1 })}
            >
              修改信息并复检
            </button>
            <button
              className="button primary"
              onClick={() => {
                patch({ stage: 0 });
                setMessage("原文与上一轮报告已保留，可编辑后重新检查");
              }}
            >
              编辑原始方案
            </button>
          </div>
        </>
      )}
      <section className="audit-sources">
        <h2>检查依据与适用边界</h2>
        <p>
          动物实验的样本分组、实验单位、样本量决定依据与偏倚控制参考以下指南。具体检查规则是本工具的有限实现，不代表机构认证。
        </p>
        <a
          href="https://arriveguidelines.org/arrive-guidelines"
          target="_blank"
          rel="noreferrer"
        >
          ARRIVE 2.0 研究报告指南
        </a>
        <a
          href="https://eda.nc3rs.org.uk/experimental-design-group"
          target="_blank"
          rel="noreferrer"
        >
          NC3Rs EDA 分组与样本量说明
        </a>
      </section>
    </div>
  );
}
