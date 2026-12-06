import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import type { AnalyzedEdge, Analysis } from "../domain/types";

const BOX = {
  intervention: { x: 36, y: 176, w: 220, h: 116 },
  mediator: { x: 390, y: 176, w: 220, h: 116 },
  phenotype: { x: 744, y: 176, w: 220, h: 116 },
  confounder: { x: 390, y: 22, w: 220, h: 108 },
} as const;

export function ChainGraph({ analysis }: { analysis: Analysis }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { script, edges } = analysis;
  const confounder = script.confounders[0];

  return (
    <div className="graph-wrap">
      <div className="graph">
        <svg viewBox="0 0 1000 540" className="graph-svg" aria-hidden="true">
          <defs>
            <marker id="arrow-supported" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#0e6b62" />
            </marker>
            <marker id="arrow-broken" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#9c341f" />
            </marker>
          </defs>
          {edges.map((edge) => (
            <motion.path
              key={edge.id}
              d={pathFor(edge)}
              className={"edge-line " + edge.status}
              markerEnd={edge.status === "broken" ? "url(#arrow-broken)" : "url(#arrow-supported)"}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reduce ? 0 : edge.ring * 0.12, duration: 0.45 }}
            />
          ))}
          {confounder ? <path d="M 500 130 L 500 176" className="edge-line confound" /> : null}
        </svg>
        <Node box={BOX.intervention} kicker="干预" name={script.intervention.name} />
        <Node box={BOX.mediator} kicker="中介" name={script.mediator.name} />
        <Node box={BOX.phenotype} kicker="表型" name={script.phenotype.name} />
        {confounder ? (
          <div className="g-node confounder" style={boxStyle(BOX.confounder)}>
            <span>未写入假设</span>
            <strong>{confounder.name}</strong>
          </div>
        ) : null}
        {edges.map((edge) => (
          <button
            key={edge.id}
            type="button"
            className={`edge-tag ${edge.status}`}
            style={tagStyle(edge)}
            onClick={() => navigate(`/edge/${edge.id}`)}
          >
            {edge.status === "supported"
              ? `第 ${edge.ring} 环 · 有证据`
              : edge.status === "indirect"
                ? `第 ${edge.ring} 环 · 间接`
                : `！！！ 第 ${edge.ring} 环断了`}
          </button>
        ))}
      </div>
      <ol className="ring-list">
        {edges.map((edge) => (
          <li key={edge.id}>
            <button type="button" onClick={() => navigate(`/edge/${edge.id}`)}>
              <span>第 {edge.ring} 环</span>
              <strong>
                {edge.fromName} → {edge.toName}
              </strong>
              <em className={edge.status}>
                {edge.status === "supported" ? "有证据" : edge.status === "indirect" ? "间接证据" : "！！！ 断链"}
              </em>
            </button>
          </li>
        ))}
        {confounder ? (
          <li>
            <div className="ring-note">
              <span>未写入假设</span>
              <strong>{confounder.name}</strong>
              <em>不是因果边</em>
            </div>
          </li>
        ) : null}
      </ol>
    </div>
  );
}

function Node({
  box,
  kicker,
  name,
}: {
  box: { x: number; y: number; w: number; h: number };
  kicker: string;
  name: string;
}) {
  return (
    <div className="g-node" style={boxStyle(box)}>
      <span>{kicker}</span>
      <strong>{name}</strong>
    </div>
  );
}

function boxStyle(box: { x: number; y: number; w: number; h: number }) {
  return {
    left: `${box.x / 10}%`,
    top: `${(box.y / 540) * 100}%`,
    width: `${box.w / 10}%`,
    height: `${(box.h / 540) * 100}%`,
  };
}

function pathFor(edge: AnalyzedEdge): string {
  if (edge.ring === 1) return "M 256 234 H 390";
  if (edge.ring === 2) return "M 610 234 H 744";
  return "M 146 292 C 146 470, 854 470, 854 292";
}

function tagStyle(edge: AnalyzedEdge) {
  if (edge.ring === 1) return { left: "32.4%", top: "41%" };
  if (edge.ring === 2) return { left: "67.6%", top: "41%" };
  return { left: "50%", top: "78%" };
}
