import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { SCRIPTS } from "../domain/scripts";
import { useSession } from "../state/session";

const ROLE_LABEL = {
  intervention: "干预",
  mediator: "中介",
  phenotype: "表型",
} as const;

export function ReadPage() {
  const navigate = useNavigate();
  const { text, analysis, confirmNodes, submit } = useSession();
  const reduce = useReducedMotion();
  const [instant, setInstant] = useState(false);
  const [finished, setFinished] = useState(0);

  useEffect(() => {
    setInstant(false);
    setFinished(0);
  }, [analysis?.script.id]);

  if (!text.trim()) return <Navigate to="/assume" replace />;

  if (!analysis) {
    return (
      <div className="narrow">
        <p className="eyebrow">拆不开</p>
        <h1>证据脚本里没有这句话</h1>
        <blockquote>{text}</blockquote>
        <p className="lede">参赛版本不会把一句对不上的话补成因果链。可以改写，或改用三套已经准备好的演示。</p>
        <div className="actions">
          <button type="button" className="primary" onClick={() => navigate("/assume")}>
            返回修改
          </button>
        </div>
        <div className="quiet-list">
          {SCRIPTS.map((script) => (
            <button
              key={script.id}
              type="button"
              className="quiet"
              onClick={() => {
                submit(script.hypothesis, script.id);
                navigate("/read");
              }}
            >
              <b>{script.title}</b>
              <span>{script.hypothesis}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const nodes = [analysis.script.intervention, analysis.script.mediator, analysis.script.phenotype];

  return (
    <div className="narrow">
      <p className="eyebrow">第二步 · 系统读到的节点</p>
      <h1>先确认它读懂了什么</h1>
      <blockquote>{analysis.script.hypothesis}</blockquote>
      <div className="node-row">
        {nodes.map((node, index) => (
          <article key={node.id} className="read-node" style={{ animationDelay: `${index * 0.16}s` }}>
            <span>{ROLE_LABEL[node.role]}</span>
            <TypeName
              text={node.name}
              delay={index * 280}
              instant={Boolean(reduce) || instant}
              onDone={() => setFinished((count) => count + 1)}
            />
          </article>
        ))}
      </div>
      {analysis.script.confounders.map((item) => (
        <aside key={item.id} className="confound-note">
          <span>未写入假设</span>
          <strong>{item.name}</strong>
          <p>{item.note}</p>
        </aside>
      ))}
      <div className="actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            confirmNodes();
            navigate("/chain");
          }}
        >
          节点无误，看因果链
        </button>
        <button type="button" className="secondary" onClick={() => navigate("/assume")}>
          返回修改
        </button>
        {reduce || instant || finished >= 3 ? null : (
          <button type="button" className="secondary" onClick={() => setInstant(true)}>
            跳过动画
          </button>
        )}
      </div>
    </div>
  );
}

function TypeName({
  text,
  delay,
  instant,
  onDone,
}: {
  text: string;
  delay: number;
  instant: boolean;
  onDone: () => void;
}) {
  const [count, setCount] = useState(instant ? text.length : 0);
  const reported = useRef(false);

  useEffect(() => {
    if (count === text.length && !reported.current) {
      reported.current = true;
      onDone();
    }
  }, [count, onDone, text.length]);

  useEffect(() => {
    if (instant) {
      setCount(text.length);
      return;
    }
    setCount(0);
    let timer = 0;
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        setCount((current) => {
          if (current >= text.length) {
            window.clearInterval(timer);
            return current;
          }
          return current + 1;
        });
      }, 32);
    }, delay);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [delay, instant, text]);

  return <strong>{text.slice(0, count)}</strong>;
}
