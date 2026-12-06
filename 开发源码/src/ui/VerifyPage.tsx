import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LAB_SCRIPTS } from "../domain/lab-scripts";
import { useLab } from "../state/lab-session";

export function VerifyPage() {
  const navigate = useNavigate();
  const { text, submit } = useLab();
  const [draft, setDraft] = useState(text);

  function open(id: string, planText: string) {
    submit(planText, id);
    navigate("/verify/steps");
  }

  function submitDraft() {
    submit(draft);
    navigate("/verify/steps");
  }

  return (
    <div className="narrow">
      <p className="eyebrow">实验方案 · 第一步</p>
      <h1>把方案交给规则</h1>
      <p className="lede">本入口只查实验步骤，不判断机制假设是否成立。演示用写好的三份方案，粘贴对不上的文字不会编出检查结果。</p>
      <textarea
        className="plan-input"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="粘贴一整段方案，或点下面的预填剧本"
        rows={7}
      />
      <div className="actions">
        <button type="button" className="primary" onClick={submitDraft} disabled={draft.trim().length === 0}>
          拆成步骤
        </button>
      </div>
      <section className="demo-grid lab-demos" aria-label="三份方案">
        {LAB_SCRIPTS.map((script) => (
          <button key={script.id} type="button" className="demo-card" onClick={() => open(script.id, script.planText)}>
            <span className={`kicker kicker-${script.id}`}>{script.title}</span>
            <strong>{script.kicker}</strong>
            <span>{script.planText}</span>
          </button>
        ))}
      </section>
    </div>
  );
}
