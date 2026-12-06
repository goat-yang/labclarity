import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useLab } from "../state/lab-session";

export function VerifyReportPage() {
  const navigate = useNavigate();
  const { scanned, review, reset } = useLab();
  const [copied, setCopied] = useState("");
  if (!scanned || !review) return <Navigate to="/verify/scan" replace />;

  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
    } catch {
      setCopied("");
    }
  }

  return (
    <div>
      <p className="eyebrow">实验方案 · 第五步</p>
      <div className="verdict-row">
        <div>
          <h1>{review.verdictLabel}</h1>
          <p className="lede">{review.headline}</p>
          {review.allowsClaim ? (
            <p className="claim-ok">当前证据能够支撑该结论。</p>
          ) : (
            <div className="derive-step broken">
              <strong>！！！ 结论被挡住</strong>
              <p>！！！ 致命缺陷还在，不能写「当前证据能够支撑该结论」。</p>
            </div>
          )}
        </div>
        <div className={`stamp ${review.verdict === "pass" ? "complete" : "incomplete"}`}>{review.verdictLabel}</div>
      </div>
      <section className="report-grid">
        <div>
          <h2>致命缺陷</h2>
          {review.fatals.length === 0 ? <p className="quiet-line">没有挡住结论的缺陷。</p> : null}
          {review.fatals.map((rule) => (
            <article key={rule.id} className="derive-step broken">
              <span>{rule.id} {rule.name}</span>
              <strong>！！！ {rule.finding}</strong>
            </article>
          ))}
        </div>
        <div>
          <h2>风险提示</h2>
          {review.risks.length === 0 ? <p className="quiet-line">没有需要单独解释的风险。</p> : null}
          {review.risks.map((rule) => (
            <article key={rule.id} className="risk-card">
              <span>{rule.id} {rule.name}</span>
              <strong>{rule.finding}</strong>
            </article>
          ))}
        </div>
        <div>
          <h2>可写进方案的句子</h2>
          {review.rules.filter((rule) => rule.suggestion).length === 0 ? <p className="quiet-line">没有要补的句子。</p> : null}
          {review.rules
            .filter((rule) => rule.suggestion)
            .map((rule) => (
              <article key={rule.id} className="suggest-card">
                <span>{rule.id}</span>
                <p>{rule.suggestion}</p>
                <button type="button" className="quiet" onClick={() => copy(rule.id, rule.suggestion ?? "")}>
                  {copied === rule.id ? "已复制" : "复制"}
                </button>
              </article>
            ))}
        </div>
      </section>
      <div className="actions">
        <button type="button" className="secondary" onClick={() => navigate("/verify/flow")}>
          回到流程图
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            reset();
            navigate("/verify");
          }}
        >
          换一份方案
        </button>
      </div>
    </div>
  );
}
