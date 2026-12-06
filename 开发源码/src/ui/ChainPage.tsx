import { Navigate, useNavigate } from "react-router-dom";
import { useSession } from "../state/session";
import { ChainGraph } from "./ChainGraph";

export function ChainPage() {
  const navigate = useNavigate();
  const { confirmed, analysis, reset } = useSession();

  if (!analysis) return <Navigate to="/assume" replace />;
  if (!confirmed) return <Navigate to="/read" replace />;

  return (
    <div className="wide">
      <div className="chain-head">
        <div>
          <p className="eyebrow">第三步 · 判定</p>
          <h1>{analysis.verdictLabel}</h1>
          <blockquote>{analysis.script.hypothesis}</blockquote>
          <p className="lede">{analysis.report}</p>
        </div>
        <div className={`stamp ${analysis.verdict}`}>{analysis.verdictLabel}</div>
      </div>
      <ChainGraph analysis={analysis} />
      <section className="derive" aria-label="推导步骤">
        <p className="eyebrow">从已知条件往后推</p>
        <h2>每一步只用一篇论文能推出的结论</h2>
        <p className="lede">论文是为这三套演示准备的公开文献，不是当场检索。假设写在终点，只有干预性实验才能把箭头接上。</p>
        <ol>
          {analysis.steps.map((step) => (
            <li key={step.edgeId} className={step.status === "broken" ? "derive-step broken" : "derive-step"}>
              <span>第 {step.ring} 步 · {step.fromName} → {step.toName}</span>
              <strong>{step.headline}</strong>
              <p>{step.detail}</p>
              {step.papers
                .filter((paper) => paper.title.length > 0)
                .map((paper) => (
                  <p key={paper.id} className="paper-title">{paper.title}</p>
                ))}
            </li>
          ))}
        </ol>
        {analysis.script.confounders.map((item) => (
          <aside key={item.id} className="confound-note">
            <span>未写入假设 · {item.citation}</span>
            <strong>{item.name}</strong>
            <p>{item.note}</p>
            <p className="paper-title">{item.title}</p>
          </aside>
        ))}
      </section>
      <ul className="legend">
        <li><i className="swatch supported" />实线：这一环有干预性证据</li>
        <li><i className="swatch broken" />虚线：断链，不能用相邻两环补上</li>
        <li><i className="swatch confound" />琥珀色：假设没写的因素，不是因果边</li>
      </ul>
      <div className="actions">
        {analysis.verdict === "incomplete" ? (
          <button type="button" className="primary" onClick={() => navigate("/repair")}>
            查看补链实验
          </button>
        ) : null}
        <button
          type="button"
          className="secondary"
          onClick={() => {
            reset();
            navigate("/reason");
          }}
        >
          再验一句
        </button>
      </div>
    </div>
  );
}
