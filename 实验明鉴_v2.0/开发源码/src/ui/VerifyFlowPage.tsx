import { Navigate, useNavigate } from "react-router-dom";
import { useLab } from "../state/lab-session";

const ROLE: Record<string, string> = {
  intervention: "干预",
  control: "对照",
  readout: "检测",
  analysis: "分析",
};

export function VerifyFlowPage() {
  const navigate = useNavigate();
  const { scanned, review } = useLab();
  if (!scanned || !review) return <Navigate to="/verify/scan" replace />;

  return (
    <div>
      <p className="eyebrow">实验方案 · 第四步</p>
      <h1>按时间把步骤排开</h1>
      <p className="lede">步骤按时间往下排。红色方框标出跳过的地方，写明从哪一步跳到哪一步。</p>
      <ol className="lab-flow">
        {review.script.steps.map((step) => {
          const gap = review.gaps.find((item) => item.fromOrder === step.order);
          const marks = review.marks.filter((item) => item.stepId === step.id);
          return (
            <li key={step.id} className="flow-slot">
              <article className={marks.some((item) => item.text.includes("！！！")) ? "lab-node marked" : "lab-node"}>
                <span>第 {step.order} 步 · {ROLE[step.role]}</span>
                <strong>{step.name}</strong>
                <p>{step.action}</p>
                <p className="meta">检测：{step.readout}</p>
                {marks.map((mark) => (
                  <p key={mark.text} className={mark.text.includes("！！！") ? "mark-break" : "mark-risk"}>{mark.text}</p>
                ))}
              </article>
              {gap ? (
                <div className="derive-step broken flow-gap">
                  <strong>！！！ 这里跳了一步</strong>
                  <p>！！！ 从「{gap.fromName}」跳到「{gap.toName}」。{gap.note}</p>
                </div>
              ) : step.order < review.script.steps.length ? (
                <span className="flow-join" aria-hidden="true" />
              ) : null}
            </li>
          );
        })}
      </ol>
      <div className="actions">
        <button type="button" className="primary" onClick={() => navigate("/verify/report")}>
          看校验报告
        </button>
      </div>
    </div>
  );
}
