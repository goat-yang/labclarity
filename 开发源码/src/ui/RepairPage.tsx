import { Navigate, useNavigate } from "react-router-dom";
import { useSession } from "../state/session";

export function RepairPage() {
  const navigate = useNavigate();
  const { analysis, confirmed, reset } = useSession();

  if (!analysis) return <Navigate to="/assume" replace />;
  if (!confirmed) return <Navigate to="/read" replace />;
  if (analysis.verdict === "complete" || !analysis.breakEdge || !analysis.suggestion) {
    return <Navigate to="/chain" replace />;
  }

  const edge = analysis.breakEdge;

  return (
    <div className="narrow">
      <p className="eyebrow">只补断掉的那一环</p>
      <h1>缺的是一次直接验证</h1>
      <div className="repair-pair">
        <div>
          <span>要干预</span>
          <strong>{edge.fromName}</strong>
        </div>
        <div>
          <span>直接测量</span>
          <strong>{edge.toName}</strong>
        </div>
      </div>
      <div className="derive-step broken">
        <strong>！！！ 推导停在这里</strong>
        <p>！！！ {analysis.suggestion}</p>
      </div>
      <div className="actions">
        <button type="button" className="primary" onClick={() => navigate("/chain")}>
          回到链路
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            reset();
            navigate("/reason");
          }}
        >
          换一条假设
        </button>
      </div>
    </div>
  );
}
