import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { SCRIPTS } from "../domain/scripts";
import { useSession } from "../state/session";

export function HomePage() {
  const navigate = useNavigate();
  const { submit } = useSession();
  const reduce = useReducedMotion();

  function openScript(id: string, hypothesis: string) {
    submit(hypothesis, id);
    navigate("/read");
  }

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">生物医药 · 因果链</p>
        <h1>这句假设，链得上吗</h1>
        <p className="lede">
          实验明鉴把一句话拆成干预、中介和表型，再检查每一环有没有能对上的证据。链能接上，就留下路径和出处。链接不上，就停在断点，并只建议补那一环。
        </p>
        <button type="button" className="primary" onClick={() => navigate("/assume")}>
          写下假设
        </button>
      </section>
      <section className="demo-grid" aria-label="三套演示">
        {SCRIPTS.map((script, index) => (
          <motion.button
            key={script.id}
            type="button"
            className="demo-card"
            onClick={() => openScript(script.id, script.hypothesis)}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : 0.08 * index, duration: 0.35 }}
          >
            <span className={`kicker kicker-${script.id}`}>{script.title}</span>
            <strong>{script.kicker}</strong>
            <span>{script.hypothesis}</span>
          </motion.button>
        ))}
      </section>
    </div>
  );
}
