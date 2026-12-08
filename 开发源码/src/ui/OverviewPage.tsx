import { useState } from "react";
import { REASON_CASES, STATE_LABEL, caseTone } from "../domain/demo-cases";
import { LAB_SCRIPTS } from "../domain/lab-scripts";
import { reviewLab } from "../domain/lab-engine";
import { Icon } from "./Icon";
export function ScienceArt({ type }: { type: "reason" | "verify" }) {
  return (
    <svg
      className={"science-art " + type}
      viewBox="0 0 440 140"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={"art-" + type} x2="1" y2="1">
          <stop stopColor={type === "reason" ? "#e4e9ff" : "#d8f4ed"} />
          <stop
            offset="1"
            stopColor={type === "reason" ? "#f7f3ff" : "#f3fbf7"}
          />
        </linearGradient>
      </defs>
      <rect width="440" height="140" rx="12" fill={"url(#art-" + type + ")"} />
      {type === "reason" ? (
        <>
          <g fill="none" stroke="#8194d7" strokeWidth="2">
            <path d="M60 20C155 30 40 110 140 123M140 20C40 30 155 110 60 123" />
            {[30, 45, 60, 75, 90, 105, 120].map((y, i) => (
              <path
                key={y}
                d={`M${i % 2 ? 76 : 65} ${y}h${i % 2 ? 47 : 65}`}
                opacity=".5"
              />
            ))}
          </g>
          <g fill="none" stroke="#a6a6df" strokeWidth="2">
            <path d="m202 80 35-37 45 35-30 35zM282 78h48l26-36M330 78l23 35" />
          </g>
          {[
            [202, 80, 12],
            [237, 43, 16],
            [282, 78, 13],
            [252, 113, 10],
            [356, 42, 17],
            [353, 113, 11],
          ].map(([x, y, r], i) => (
            <g key={x}>
              <circle cx={x} cy={y} r={r + 7} fill="white" opacity=".55" />
              <circle
                cx={x}
                cy={y}
                r={r}
                fill={
                  [
                    "#778de0",
                    "#9c84dc",
                    "#557fca",
                    "#a7a4dd",
                    "#63b5bc",
                    "#a38ed5",
                  ][i]
                }
              />
              <circle
                cx={x - 3}
                cy={y - 4}
                r={r / 3}
                fill="white"
                opacity=".4"
              />
            </g>
          ))}
        </>
      ) : (
        <>
          <g transform="translate(65 19) rotate(-12 75 50)">
            <rect
              width="180"
              height="100"
              rx="14"
              fill="white"
              stroke="#91cbbb"
              strokeWidth="2"
            />
            {[0, 1, 2].flatMap((y) =>
              [0, 1, 2, 3, 4, 5].map((x) => (
                <circle
                  key={x + "-" + y}
                  cx={23 + x * 27}
                  cy={23 + y * 27}
                  r="8"
                  fill={(x + y) % 3 ? "#d3eee4" : "#74bfa6"}
                  stroke="#a2d3c1"
                />
              )),
            )}
          </g>
          <g
            transform="translate(295 5) rotate(22 30 70)"
            fill="none"
            stroke="#4f9e8c"
            strokeWidth="3"
          >
            <path d="M20 5h20v72H20z" fill="#ffffffb0" />
            <path d="M24 77v25l6 12 6-12V77M15 5h30M30 114v12" />
          </g>
          <circle cx="352" cy="111" r="15" fill="#58bca6" opacity=".2" />
          <path
            d="m345 111 5 5 10-12"
            fill="none"
            stroke="#439f87"
            strokeWidth="3"
          />
        </>
      )}
    </svg>
  );
}
export function OverviewPage({
  start,
  recordCount,
}: {
  start: (mode: "reason" | "verify", id?: string) => void;
  recordCount: number;
}) {
  const [caseId, setCaseId] = useState("B"),
    [edge, setEdge] = useState(2);
  const c = REASON_CASES.find((c) => c.id === caseId)!;
  const edgeIndex = Math.min(edge, c.states.length - 1);
  const reviews = LAB_SCRIPTS.map(reviewLab),
    colors = { direct: "#5bd7ad", indirect: "#edbd64", missing: "#f18398" };
  const totals = { direct: 0, indirect: 0, missing: 0 };
  REASON_CASES.forEach((item) => {
    item.states.forEach((s) => totals[s]++);
    if (item.directState) totals[item.directState]++;
  });
  const relationCount = totals.direct + totals.indirect + totals.missing;
  return (
    <div className="overview">
      <header className="overview-heading">
        <div>
          <p className="eyebrow">LABCLARITY · EXPERIMENT DESIGN REVIEW</p>
          <h1>生物实验逻辑审查总览</h1>
          <p>连接干预、机制与表型，让每个缺口都有位置。</p>
        </div>
        <span className="demo-tag">
          <i />
          预设剧本展示 · 非实时科研数据
        </span>
      </header>
      <div className="overview-stats">
        {[
          ["双引擎协同", "2", "假设推演 / 方案校验", "network"],
          ["预设演示案例", "7", "四则假设 · 三则方案", "flask"],
          ["实验设计规则", "6", "从对照到可重复性", "shield"],
          ["已完成研究", String(recordCount), "当前浏览器真实记录", "clock"],
        ].map(([label, value, note, icon]) => (
          <article key={label}>
            <span className="overview-stat-icon">
              <Icon name={icon} size={24} />
            </span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
              <small>{note}</small>
            </div>
          </article>
        ))}
      </div>
      <div className="overview-grid">
        <aside className="overview-left">
          <section className="screen-panel">
            <ScreenTitle title="假设案例" sub="选择一个场景，更新中央链路" />
            {REASON_CASES.map((x) => (
              <button
                className={"screen-case " + (c.id === x.id ? "selected" : "")}
                key={x.id}
                onClick={() => {
                  setCaseId(x.id);
                  setEdge(x.directState === "missing" ? -1 : Math.min(2, x.states.length - 1));
                }}
                aria-pressed={c.id === x.id}
              >
                <span className="case-letter">{x.id}</span>
                <span>
                  <b>{x.title}</b>
                  <small>{x.tag}</small>
                </span>
                <strong>
                  {x.score}
                  <small>%</small>
                </strong>
              </button>
            ))}
          </section>
          <section className="screen-panel">
            <ScreenTitle
              title="证据状态构成"
              sub={`四则假设，共 ${relationCount} 段关系`}
            />
            <div className="donut-section">
              <div
                className="evidence-donut"
                role="img"
                aria-label={`预设关系：直接支持${totals.direct}段、间接支持${totals.indirect}段、证据缺失${totals.missing}段`}
              >
                <div>
                  <strong>{relationCount}</strong>
                  <span>段关系</span>
                </div>
              </div>
              <ul>
                {Object.entries(totals).map(([s, n]) => (
                  <li key={s}>
                    <i
                      style={{ background: colors[s as keyof typeof colors] }}
                    />
                    {STATE_LABEL[s as keyof typeof STATE_LABEL]}
                    <b>{n}</b>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </aside>
        <section className="screen-panel screen-center">
          <ScreenTitle title="因果链路 · 逐环核验" sub={c.boundary} />
          <div className="screen-case-heading">
            <span>
              剧本 {c.id} / {c.title}
            </span>
            <b style={{ color: colors[caseTone(c.tag) as keyof typeof colors] }}>
              {c.tag}
            </b>
          </div>
          <div className="screen-score">
            <div className="score-orbit">
              <span>
                {c.score}
                <small>%</small>
              </span>
            </div>
            <div>
              <h2>{c.conclusion}</h2>
              <p>完整度按已核对论文的实验类型计算，不代表科研置信度。</p>
            </div>
          </div>
          <div
            className="screen-chain-scroll"
            tabIndex={0}
            role="region"
            aria-label="因果链，可左右滚动"
          >
            <div className="screen-chain">
              {c.nodes.map((n, i) => (
                <div className="screen-unit" key={n}>
                  <div className="screen-node">
                    <span>{i === 0 ? "干预" : i === c.nodes.length - 1 ? "表型" : "机制"}</span>
                    <Icon
                      name={i === 0 ? "flask" : i === c.nodes.length - 1 ? "shield" : "network"}
                      size={27}
                    />
                    <b>{n}</b>
                  </div>
                  {i < c.nodes.length - 1 && (
                    <button
                      className={
                        "screen-link " +
                        c.states[i] +
                        (edgeIndex === i ? " chosen" : "")
                      }
                      aria-label={`${n}到${c.nodes[i + 1]}：${STATE_LABEL[c.states[i]]}，查看说明`}
                      onClick={() => setEdge(i)}
                    >
                      <span>{STATE_LABEL[c.states[i]]}</span>
                      <i />
                      <small>查看说明</small>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          {c.confound && (
            <div className="screen-confound">
              <Icon name="warning" size={18} />
              潜在混杂：{c.confound}
            </div>
          )}
          {c.directState && (
            <button
              className={"screen-link " + c.directState + (edge < 0 ? " chosen" : "")}
              onClick={() => setEdge(-1)}
            >
              直接试验 · {STATE_LABEL[c.directState]}
            </button>
          )}
          <div className="screen-edge-detail">
            <span
              style={{
                color: colors[(edge < 0 ? c.directState : c.states[edgeIndex]) || "missing"],
              }}
            >
              {STATE_LABEL[(edge < 0 ? c.directState : c.states[edgeIndex]) || "missing"]}
            </span>
            <b>
              {edge < 0
                ? `${c.nodes[0]} → ${c.nodes[c.nodes.length - 1]}`
                : `${c.nodes[edgeIndex]} → ${c.nodes[edgeIndex + 1]}`}
            </b>
            <p>
              {(edge < 0 ? c.directRing || [] : c.edges[edgeIndex] || [])
                .map((paper) => `${paper.source}。${paper.summary}`)
                .join("") || c.gap}
            </p>
          </div>
          <button
            className="button screen-primary"
            onClick={() => start("reason", c.id)}
          >
            进入该假设的完整推演
          </button>
        </section>
        <aside className="overview-right">
          <section className="screen-panel">
            <ScreenTitle
              title="实验方案风险分布"
              sub="按固定规则计算，展示三个预设方案"
            />
            <div className="risk-chart">
              {reviews.map((r, i) => (
                <div className="risk-bar-row" key={r.script.id}>
                  <span>剧本 {"DEF"[i]}</span>
                  <div className="risk-track">
                    <i
                      className="fatal-bar"
                      style={{ width: (r.fatals.length / 3) * 100 + "%" }}
                    />
                    <i
                      className="risk-bar"
                      style={{ width: (r.risks.length / 3) * 100 + "%" }}
                    />
                  </div>
                  <b>{r.fatals.length + r.risks.length}</b>
                </div>
              ))}
            </div>
            <div className="screen-legend">
              <span>
                <i className="fatal-bar" />
                致命缺陷
              </span>
              <span>
                <i className="risk-bar" />
                风险提示
              </span>
            </div>
            <div className="screen-rule-list">
              {reviews.map((r, i) => (
                <button
                  key={r.script.id}
                  onClick={() => start("verify", r.script.id)}
                >
                  <span>剧本 {"DEF"[i]}</span>
                  <b>
                    {r.fatals.length} 项致命 / {r.risks.length} 项风险
                  </b>
                  <Icon name="chevron" size={16} />
                </button>
              ))}
            </div>
          </section>
          <section className="screen-panel next-action">
            <ScreenTitle
              title="当前案例 · 补链动作"
              sub="把缺口转成可执行的验证方向"
            />
            <span className="next-icon">
              <Icon name="flask" size={27} />
            </span>
            <p>{c.suggestion}</p>
            <small>建议来自预设剧本；未自动生成新方案。</small>
          </section>
        </aside>
      </div>
      <footer className="overview-footer">
        <Icon name="shield" size={17} />
        <span>展示范围：7 个案例 / 6 条规则 / 3 种证据状态</span>
        <span>未接入真实文献检索 · 可选模型读取请使用本机服务版</span>
      </footer>
    </div>
  );
}
function ScreenTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="screen-title">
      <h2>{title}</h2>
      <p>{sub}</p>
    </div>
  );
}
