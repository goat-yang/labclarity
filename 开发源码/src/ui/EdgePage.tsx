import { Navigate, useNavigate, useParams } from "react-router-dom";
import { edgeById } from "../domain/engine";
import { useSession } from "../state/session";

export function EdgePage() {
  const navigate = useNavigate();
  const { edgeId = "" } = useParams();
  const { confirmed, analysis } = useSession();

  if (!analysis) return <Navigate to="/assume" replace />;
  if (!confirmed) return <Navigate to="/read" replace />;

  const edge = edgeById(analysis, edgeId);
  if (!edge) {
    return (
      <div className="narrow">
        <h1>这条边不在当前链上</h1>
        <button type="button" className="primary" onClick={() => navigate("/chain")}>
          返回链路
        </button>
      </div>
    );
  }

  const causal = edge.evidences.filter((item) => item.experimentType === "interventional");
  const observed = edge.evidences.filter((item) => item.experimentType === "observational");

  return (
    <div className="narrow">
      <p className="eyebrow">第 {edge.ring} 环</p>
      <h1>
        {edge.fromName}
        <span className="arrow"> → </span>
        {edge.toName}
      </h1>
      <p className={`status-line ${edge.status}`}>
        {edge.status === "supported" ? "有证据" : edge.status === "indirect" ? "只有间接证据" : "！！！ 断链"}
      </p>
      <p className="lede">
        每条记录写明论文、实验类型，以及它能不能把这两个节点接上。观察性关联和阴性结果都留在这里，但不能把这条边画成已经成立。
      </p>
      {[...causal, ...observed].map((item) => (
        <EvidenceCard key={item.id} item={item} fromName={edge.fromName} toName={edge.toName} />
      ))}
      {edge.status === "broken" ? (
        <div className="derive-step broken">
          <strong>！！！ 这一步接不上</strong>
          <p>！！！ 从「{edge.fromName}」推不到「{edge.toName}」。相邻两环成立，也不能把这一步补上。</p>
        </div>
      ) : null}
      <div className="actions">
        <button type="button" className="primary" onClick={() => navigate("/chain")}>
          返回链路
        </button>
        {edge.status === "broken" ? (
          <button type="button" className="secondary" onClick={() => navigate("/repair")}>
            看这一环怎么补
          </button>
        ) : null}
      </div>
    </div>
  );
}

function EvidenceCard({
  item,
  fromName,
  toName,
}: {
  item: {
    source: string;
    title: string;
    experimentType: "interventional" | "observational";
    system: string;
    summary: string;
    conclusion: string;
    supports?: boolean;
  };
  fromName: string;
  toName: string;
}) {
  const licenses = item.experimentType === "interventional" && item.supports !== false && item.conclusion.length > 0;
  if (!licenses) {
    return (
      <article className="derive-step broken">
        <span>{item.source}</span>
        <strong>！！！ 这篇不能把这一步接上</strong>
        <p>！！！ {item.summary}</p>
        <p className="paper-title">{item.title}</p>
      </article>
    );
  }
  return (
    <article className="evidence">
      <div className="evidence-top">
        <span>{item.source}</span>
        <b>干预性实验</b>
      </div>
      <p>{item.summary}</p>
      <p className="paper-title">{item.title}</p>
      <p className="meta">本步可得出：{item.conclusion}</p>
      <p className="meta">体系：{item.system}</p>
      <p className="meta">接上的关系：{fromName} → {toName}</p>
    </article>
  );
}
