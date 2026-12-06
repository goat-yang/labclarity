import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { useLab } from "../state/lab-session";

export function VerifyScanPage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { structured, review, scanned, finishScan } = useLab();
  const total = review?.rules.length ?? 0;
  const [shown, setShown] = useState(scanned || reduce ? total : 0);

  useEffect(() => {
    if (!review || shown >= review.rules.length) return;
    const timer = window.setTimeout(() => setShown((count) => count + 1), 420);
    return () => window.clearTimeout(timer);
  }, [review, shown]);

  if (!structured || !review) return <Navigate to="/verify/steps" replace />;

  const visible = review.rules.slice(0, shown);
  const hits = visible.filter((rule) => rule.status === "hit").length;
  const done = shown >= review.rules.length;

  return (
    <div>
      <p className="eyebrow">实验方案 · 第三步</p>
      <div className="scan-head">
        <h1>六条规则逐条过</h1>
        <p className="hit-count" aria-live="polite">命中 {hits}</p>
      </div>
      <ol className="rule-list">
        {visible.map((rule) => (
          <li key={rule.id} className={rule.severity === "fatal" ? "rule fatal" : rule.severity === "risk" ? "rule risk" : "rule pass"}>
            <b>{rule.status === "pass" ? "通过" : rule.severity === "fatal" ? "致命" : "风险"}</b>
            <div>
              <strong>{rule.id} {rule.name}</strong>
              <p>{rule.status === "pass" ? rule.finding : rule.finding}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="actions">
        {!done ? (
          <button type="button" className="secondary" onClick={() => setShown(review.rules.length)}>
            跳过动画
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            onClick={() => {
              finishScan();
              navigate("/verify/flow");
            }}
          >
            看步骤怎么接
          </button>
        )}
      </div>
    </div>
  );
}
