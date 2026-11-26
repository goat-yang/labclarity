import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";

export function GatePage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">生物医药 · 两个入口</p>
        <h1>想法和方案，分开查</h1>
        <p className="lede">
          一句假设只回答生物学上说不说得通。一份实验方案只回答步骤走不走得通。两套检查不混用。
        </p>
      </section>
      <section className="gate-grid" aria-label="两个入口">
        <motion.button
          type="button"
          className="gate-card reason"
          onClick={() => navigate("/reason")}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span>入口一</span>
          <strong>假设逻辑推演</strong>
          <em>这个想法在生物学上说得通吗</em>
          <p>拆成干预、中介和表型，只查每一环有没有直接证据。不追问对照组和样本量。</p>
        </motion.button>
        <motion.button
          type="button"
          className="gate-card verify"
          onClick={() => navigate("/verify")}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: reduce ? 0 : 0.08 }}
        >
          <span>入口二</span>
          <strong>实验方案校验</strong>
          <em>这套步骤走不走得通</em>
          <p>按对照、时序、指标、中间验证、方法和重复六条规则扫描。不把方案补成一条机制链。</p>
        </motion.button>
      </section>
    </div>
  );
}
