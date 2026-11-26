import { Navigate, useNavigate } from "react-router-dom";
import { useLab } from "../state/lab-session";

const ROLE: Record<string, string> = {
  intervention: "干预",
  control: "对照",
  readout: "检测",
  analysis: "分析",
};

export function VerifyStepsPage() {
  const navigate = useNavigate();
  const { text, review, confirmSteps } = useLab();
  if (!text.trim()) return <Navigate to="/verify" replace />;

  if (!review) {
    return (
      <div className="narrow">
        <p className="eyebrow">实验方案 · 拆解</p>
        <h1>演示剧本里没有这份方案</h1>
        <p className="lede">当前版本只认写好的三份方案。对不上的文字不会被拆成步骤，也不会生成规则结果。</p>
        <div className="actions">
          <button type="button" className="primary" onClick={() => navigate("/verify")}>
            返回选择
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">实验方案 · 第二步</p>
      <h1>系统读到的步骤</h1>
      <p className="lede">{review.script.planText}</p>
      <ol className="step-table">
        {review.script.steps.map((step) => (
          <li key={step.id}>
            <span>第 {step.order} 步 · {ROLE[step.role]}</span>
            <strong>{step.name}</strong>
            <p>操作：{step.action}</p>
            <p>对象：{step.subject}</p>
            <p>检测：{step.readout}</p>
            <p>预期：{step.expected}</p>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            confirmSteps();
            navigate("/verify/scan");
          }}
        >
          步骤无误，开始扫描
        </button>
        <button type="button" className="secondary" onClick={() => navigate("/verify")}>
          返回修改
        </button>
      </div>
    </div>
  );
}
