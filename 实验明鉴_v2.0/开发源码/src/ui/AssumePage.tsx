import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SCRIPTS } from "../domain/scripts";
import { useSession } from "../state/session";

export function AssumePage() {
  const navigate = useNavigate();
  const { text, submit } = useSession();
  const [draft, setDraft] = useState(text);

  function go(next = draft, explicitId?: string) {
    const value = next.trim();
    if (!value) return;
    submit(value, explicitId);
    navigate("/read");
  }

  return (
    <div className="narrow">
      <p className="eyebrow">第一步</p>
      <h1>写下要检验的那句话</h1>
      <p className="lede">参赛版本只认识准备好的证据脚本。对得上，就按同一套规则拆。对不上，不会编成一条链。</p>
      <label className="composer">
        <span>假设</span>
        <textarea
          value={draft}
          rows={5}
          placeholder="例如：抑制 IDO1 会降低犬尿氨酸，从而使肿瘤缩小。"
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      <div className="actions">
        <button type="button" className="primary" disabled={!draft.trim()} onClick={() => go()}>
          拆开这句假设
        </button>
      </div>
      <div className="quiet-list">
        <p>也可以直接用三套演示</p>
        {SCRIPTS.map((script) => (
          <button key={script.id} type="button" className="quiet" onClick={() => go(script.hypothesis, script.id)}>
            <b>{script.title}</b>
            <span>{script.hypothesis}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
