import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AUDIT_SEED_KEY,
  REASON_CASES,
  STATE_LABEL,
  caseTone,
  matchReason,
  paperCatalog,
  repairDraft,
  type ReasonCase,
} from "../domain/demo-cases";
import { LAB_SCRIPTS } from "../domain/lab-scripts";
import { reviewLab } from "../domain/lab-engine";
import type { LabScript, LabStep } from "../domain/lab-types";
import { loadModelSettings, requestAssign, requestDraft, requestReasonModel } from "../server/client";
import { ModelKeyBox } from "./ModelKeyBox";
import { Icon } from "./Icon";
import { PlanAuditPage } from "./PlanAuditPage";
import { OverviewPage, ScienceArt } from "./OverviewPage";
import { exportReport } from "../domain/export-report";
type RecordItem = {
  id: string;
  mode: Mode;
  caseId: string;
  title: string;
  date: string;
  result: string;
};
type Mode = "reason" | "verify";
type Workspace = {
  mode: Mode;
  caseId: string;
  text: string;
  stage: number;
  labels: string[];
  boundary: string;
  custom?: ReasonCase;
};
function stored<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function useStored<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => stored(key, initial));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, set] as const;
}
const empty: Workspace = {
  mode: "reason",
  caseId: "B",
  text: "",
  stage: 0,
  labels: [],
  boundary: "",
};
const reasonStages = ["输入假设", "确认拆解", "链路推演", "结果报告"],
  verifyStages = [
    "输入方案",
    "方案结构化",
    "规则扫描",
    "时序流程图",
    "校验报告",
  ];
function download(
  name: string,
  body: string,
  type = "text/plain;charset=utf-8",
) {
  const u = URL.createObjectURL(new Blob(["\ufeff", body], { type }));
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
export function App() {
  const nav = useNavigate(),
    location = useLocation();
  const [reasonWork, setReasonWork] = useStored<Workspace>(
      "causalab-reason-v3",
      empty,
    ),
    [verifyWork, setVerifyWork] = useStored<Workspace>("causalab-verify-v2", {
      ...empty,
      mode: "verify",
      caseId: "lab-fatal",
    }),
    [history, setHistory] = useStored<RecordItem[]>("causalab-history-v1", []),
    [saved, setSaved] = useStored<string[]>("causalab-saved-v1", []);
  const [toast, setToast] = useState(""),
    [help, setHelp] = useState(false),
    [menu, setMenu] = useState(false);
  const page = location.pathname.startsWith("/reason")
    ? "reason"
    : location.pathname.startsWith("/verify")
      ? "verify"
      : location.pathname.slice(1) || "home";
  const work = page === "verify" ? verifyWork : reasonWork;
  function setWork(v: Workspace) {
    if (v.mode === "reason") setReasonWork(v);
    else setVerifyWork(v);
  }
  const title =
    (
      {
        home: "研究工作台",
        audit: "实验方案自检",
        overview: "演示大屏",
        reason: "假设逻辑推演",
        verify: "实验方案校验",
        evidence: "证据资料库",
        history: "研究记录",
        guide: "使用指南",
      } as Record<string, string>
    )[page] || "研究工作台";
  useEffect(() => {
    document.title = `${title} · 实验明鉴 LabClarity`;
    setMenu(false);
    document.getElementById("main")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname, title]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 3200);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function start(mode: Mode, id?: string) {
    const c = REASON_CASES.find((c) => c.id === id) || REASON_CASES[1],
      l = LAB_SCRIPTS.find((c) => c.id === id) || LAB_SCRIPTS[1];
    setWork({
      mode,
      caseId: mode === "reason" ? c.id : l.id,
      text: id ? (mode === "reason" ? c.input : l.planText) : "",
      stage: 0,
      labels: mode === "reason" ? c.nodes : [],
      boundary: c.boundary,
    });
    nav("/" + mode);
  }
  function complete(next: Workspace) {
    setWork(next);
    const c = REASON_CASES.find((c) => c.id === next.caseId),
      l = LAB_SCRIPTS.find((c) => c.id === next.caseId);
    setHistory((prev) =>
      [
        {
          id:
            globalThis.crypto?.randomUUID?.() ||
            Date.now().toString(36) + Math.random().toString(36).slice(2),
          mode: next.mode,
          caseId: next.caseId,
          title: c?.title || l?.title || "",
          date: new Date().toISOString(),
          result: c?.tag || (l ? reviewLab(l).verdictLabel : ""),
        },
        ...prev,
      ].slice(0, 50),
    );
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setToast("已复制，可直接粘贴到方案中");
    } catch {
      setToast("浏览器未允许复制，请选中文本后复制");
    }
  }
  useEffect(() => {
    if (
      ![
        "home",
        "reason",
        "verify",
        "evidence",
        "history",
        "guide",
        "overview",
        "audit",
      ].includes(page)
    )
      nav("/", { replace: true });
  }, [page, nav]);
  return (
    <div className={"layout " + (page === "overview" ? "presentation" : "")}>
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        跳到主要内容
      </a>
      <aside className={"sidebar " + (menu ? "expanded" : "")}>
        <Link to="/" className="brand">
          <span className="brand-icon">
            <Icon name="network" size={28} />
          </span>
          <span>
            <b>
              实验明鉴<span className="brand-en">LabClarity</span>
            </b>
            <small>生物实验方案逻辑自检助手</small>
          </span>
        </Link>
        <button className="new-task" onClick={() => nav("/audit")}>
          <Icon name="plus" />
          打开方案自检
        </button>
        <p className="nav-label">研究空间</p>
        <nav aria-label="主导航">
          {[
            ["home", "home", "研究工作台", "/"],
            ["audit", "shield", "实验方案自检", "/audit"],
            ["overview", "screen", "演示大屏", "/overview"],
            ["reason", "network", "假设逻辑推演", "/reason"],
            ["verify", "flask", "实验方案校验", "/verify"],
            ["evidence", "book", "证据资料库", "/evidence"],
            ["history", "clock", "研究记录", "/history"],
          ].map(([id, icon, label, path]) => (
            <Link
              className={"nav-item " + (page === id ? "active" : "")}
              to={path}
              key={id}
            >
              <Icon name={icon} />
              {label}
              {id === "history" && history.length > 0 ? (
                <span className="count">{history.length}</span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-card">
            <Icon name="shield" />
            <b>本地研究，安心探索</b>
            <p>草稿与记录保存在当前浏览器，演示过程无需联网。</p>
            <span>离线交互工具 + 演示</span>
          </div>
          <Link
            className={"nav-item " + (page === "guide" ? "active" : "")}
            to="/guide"
          >
            <Icon name="help" />
            使用指南
          </Link>
          <div className="profile">
            <span className="avatar">研</span>
            <div>
              <b>我的研究空间</b>
              <small>本地工作区</small>
            </div>
            <span className="version">v2.5 实验版</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="切换导航"
              onClick={() => setMenu(!menu)}
            >
              <Icon name="menu" />
            </button>
            <span>我的工作空间</span>
            <Icon name="chevron" size={14} />
            <b>{title}</b>
          </div>
          <div className="top-actions">
            <Link
              className="view-switch"
              to={page === "overview" ? "/" : "/overview"}
            >
              <Icon name={page === "overview" ? "home" : "screen"} size={18} />
              {page === "overview" ? "返回工作台" : "演示大屏"}
            </Link>
            <span className="offline">
              <i />
              本地运行
            </span>
            <button
              className="icon-button"
              aria-label="帮助与版本说明"
              onClick={() => setHelp(true)}
            >
              <Icon name="help" />
            </button>
            <span className="avatar small">研</span>
          </div>
        </header>
        <main id="main" tabIndex={-1} key={page}>
          {page === "audit" && <PlanAuditPage />}
          {page === "overview" && (
            <OverviewPage start={start} recordCount={history.length} />
          )}
          {page === "home" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">RESEARCH WORKSPACE</p>
                  <h1>
                    把方案里的漏洞，<span>找在实验之前。</span>
                  </h1>
                  <p>
                    输入生物实验方案，核对分组、样本与检测结论，找到问题并修改复检。
                  </p>
                </div>
                <button className="button white" onClick={() => nav("/guide")}>
                  <Icon name="play" size={17} />
                  一分钟了解实验明鉴
                </button>
              </div>
              <section className="hero-panel">
                <div className="hero-copy">
                  <span className="pill purple">
                    <Icon name="spark" size={14} />
                    证据优先 · 因果可溯
                  </span>
                  <h2>
                    从一份实验方案开始
                    <br />
                    把设计问题逐项看清。
                  </h2>
                  <p>
                    分组能否对上？检测是否支撑结论？
                    <br />
                    让缺口有定位，让修改能复检。
                  </p>
                  <div className="actions">
                    <button
                      className="button primary"
                      onClick={() => nav("/audit")}
                    >
                      <Icon name="shield" size={18} />
                      开始实验方案自检
                    </button>
                  </div>
                  <div className="hero-foot">
                    {["八项设计自检", "信息逐项确认", "修改后再检查"].map(
                      (t) => (
                        <span key={t}>
                          <Icon name="check" size={16} />
                          {t}
                        </span>
                      ),
                    )}
                  </div>
                </div>
                <div
                  className="hero-visual"
                  aria-label="因果链示意：干预、机制、表型与证据缺口"
                >
                  <div className="visual-top">
                    <span>CAUSAL CHAIN PREVIEW</span>
                    <span className="pill white">可验证的推理</span>
                  </div>
                  <div className="mini-chain">
                    {["干预因素", "作用机制", "预期表型"].map((t, i) => (
                      <div className="mini-unit" key={t}>
                        <div className={i === 2 ? "mini-end" : ""}>
                          <Icon name={["flask", "network", "search"][i]} />
                          <b>{t}</b>
                          <small>
                            {
                              [
                                "从一个假设出发",
                                "逐环挂载证据",
                                "检查证据缺口",
                              ][i]
                            }
                          </small>
                        </div>
                        {i < 2 && (
                          <span
                            className={"mini-line " + (i ? "dashed" : "")}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="visual-note">
                    <Icon name="warning" size={16} />
                    <span>证据不够，就停在断点上。</span>
                    <b>不自动补全</b>
                  </div>
                </div>
              </section>
              <div className="section-title">
                <h2>机制演示与方案剧本</h2>
                <span>辅助展示 · 仍使用预设剧本</span>
              </div>
              <div className="engine-cards">
                {(["reason", "verify"] as const).map((mode, i) => (
                  <article className={"engine-card " + mode} key={mode}>
                    <ScienceArt type={mode} />
                    <div className="engine-top">
                      <span className="engine-icon">
                        <Icon name={i ? "flask" : "network"} size={27} />
                      </span>
                      <span className="pill">
                        {i ? "实验设计审查" : "机制逻辑探索"}
                      </span>
                    </div>
                    <h2>{i ? "实验方案校验" : "假设逻辑推演"}</h2>
                    <p>
                      {i
                        ? "这套实验步骤，真的能支撑你的结论吗？"
                        : "这个想法，在生物学上说得通吗？"}
                    </p>
                    <div className="card-tags">
                      {(i
                        ? ["步骤结构化", "六项规则扫描", "断点与建议"]
                        : ["假设拆解", "因果图谱", "证据三态"]
                      ).map((t) => (
                        <span key={t}>{t}</span>
                      ))}
                    </div>
                    <div className="engine-bottom">
                      <button
                        className={"button " + (i ? "green" : "primary")}
                        onClick={() => start(mode)}
                      >
                        {i ? "开始方案校验" : "开始假设推演"}
                      </button>
                      <button
                        className="text-button"
                        onClick={() => start(mode, i ? "lab-fatal" : "B")}
                      >
                        试用{i ? "缺陷方案" : "断链示例"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="section-title">
                <h2>
                  精选演示案例 <span className="muted-tag">四则假设 · 三则方案</span>
                </h2>
                <button className="text-button" onClick={() => nav("/guide")}>
                  查看演示说明
                </button>
              </div>
              <div className="panel case-table">
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>研究主题</th>
                        <th>分析引擎</th>
                        <th>示例判定</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {REASON_CASES.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <span className="table-icon">
                              <Icon name="network" size={18} />
                            </span>
                            <b>{c.title}</b>
                            <small>剧本 {c.id}</small>
                          </td>
                          <td>假设逻辑推演</td>
                          <td>
                            <span
                              className={"badge " + caseTone(c.tag)}
                            >
                              {c.tag}
                            </span>
                          </td>
                          <td>
                            <button
                              className="text-button"
                              onClick={() => start("reason", c.id)}
                            >
                              打开示例
                            </button>
                          </td>
                        </tr>
                      ))}
                      {LAB_SCRIPTS.map((c, i) => (
                        <tr key={c.id}>
                          <td>
                            <span className="table-icon green-text">
                              <Icon name="flask" size={18} />
                            </span>
                            <b>
                              {
                                [
                                  "完整体内外方案",
                                  "缺少对照与效率验证",
                                  "mRNA 与磷酸化结论",
                                ][i]
                              }
                            </b>
                            <small>剧本 {"DEF"[i]}</small>
                          </td>
                          <td>实验方案校验</td>
                          <td>
                            <span
                              className={"badge " + (i ? "missing" : "direct")}
                            >
                              {c.title}
                            </span>
                          </td>
                          <td>
                            <button
                              className="text-button"
                              onClick={() => start("verify", c.id)}
                            >
                              打开示例
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <footer className="page-footer">
                <Icon name="shield" size={16} />
                用证据约束推理，用规则审视设计。
                <span>方案自检使用本地规则；假设剧本按已核对论文计算，不做当场检索</span>
              </footer>
            </>
          )}
          {(page === "reason" || page === "verify") && (
            <Research
              key={page}
              mode={page}
              work={work}
              update={setWork}
              complete={complete}
              start={start}
              notify={setToast}
              copy={copy}
              sendRepair={(text) => {
                sessionStorage.setItem(AUDIT_SEED_KEY, text);
                nav("/audit");
              }}
              saved={saved}
              toggleSave={(id) => {
                setSaved((p) =>
                  p.includes(id) ? p.filter((x) => x !== id) : [...p, id],
                );
                setToast(
                  saved.includes(id) ? "已取消收藏" : "已收藏到证据资料库",
                );
              }}
            />
          )}
          {page === "guide" && <Guide start={start} />}
          {page === "history" && (
            <>
              <PageTitle
                eyebrow="RESEARCH HISTORY"
                title="研究记录"
                text="在这里回顾已完成的分析。记录保存在当前浏览器中。"
              />
              <div className="section-title">
                <span>{history.length} 条分析记录</span>
                {history.length > 0 && (
                  <button
                    className="text-button"
                    onClick={() =>
                      download(
                        "实验明鉴研究记录.json",
                        JSON.stringify(history, null, 2),
                        "application/json",
                      )
                    }
                  >
                    导出全部记录
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <Empty
                  icon="clock"
                  title="你的第一条研究记录，从这里开始"
                  text="完成一次推演或校验后，结果会自动记录在这里。"
                  action={() => start("reason")}
                  label="开始一次研究"
                />
              ) : (
                <div className="history-list">
                  {history.map((h) => (
                    <article className="panel history-item" key={h.id}>
                      <span className="engine-icon">
                        <Icon
                          name={h.mode === "reason" ? "network" : "flask"}
                        />
                      </span>
                      <div>
                        <h2>{h.title}</h2>
                        <p>
                          {h.mode === "reason"
                            ? "假设逻辑推演"
                            : "实验方案校验"}{" "}
                          ·{" "}
                          {new Date(h.date).toLocaleString("zh-CN", {
                            timeZone: "Asia/Shanghai",
                          })}
                        </p>
                      </div>
                      <span className="badge indirect">{h.result}</span>
                      <button
                        className="button white"
                        onClick={() => start(h.mode, h.caseId)}
                      >
                        重新分析
                      </button>
                      <button
                        className="icon-button"
                        aria-label={"删除记录 " + h.title}
                        onClick={() =>
                          setHistory((p) => p.filter((x) => x.id !== h.id))
                        }
                      >
                        <Icon name="trash" />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
          {page === "evidence" && (
            <EvidenceLibrary
              saved={saved}
              toggle={(id) => setSaved((p) => p.filter((x) => x !== id))}
              start={start}
            />
          )}
        </main>
      </div>
      <div className={"toast " + (toast ? "visible" : "")} role="status">
        {toast && (
          <>
            <Icon name="check" size={18} />
            {toast}
          </>
        )}
      </div>
      {help && (
        <Modal title="关于实验明鉴 LabClarity" close={() => setHelp(false)}>
          <p>面向生物医药研究的因果逻辑与实验设计审查工作台。</p>
          <div className="notice">
            当前为 v2.5 独立实验版。方案自检支持文字输入、信息核对和修改复检；本机服务版另支持文字层 PDF 上传与可选模型读取。
            离线文件仅使用本地规则，模型密钥在刷新后清空。假设推演保留四则已核对剧本；其他句子的关系需逐环人工核对。
            未接入真实文献检索。完整度按已核对论文的实验类型计算，不是科研置信度。
          </div>
          <p>
            与通用问答的区别：把结论拆成可检查的环节，保留间接证据和断点，再用固定规则定位实验设计中的缺口。
          </p>
          <button
            className="button primary"
            onClick={() => {
              setHelp(false);
              nav("/guide");
            }}
          >
            查看使用与演示指南
          </button>
        </Modal>
      )}
    </div>
  );
}
function PageTitle({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </div>
  );
}
function Empty({
  icon,
  title,
  text,
  action,
  label,
}: {
  icon: string;
  title: string;
  text: string;
  action: () => void;
  label: string;
}) {
  return (
    <div className="panel empty">
      <span className="engine-icon">
        <Icon name={icon} size={30} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      <button className="button primary" onClick={action}>
        {label}
      </button>
    </div>
  );
}
function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={drawer ? "modal drawer" : "modal"}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-labelledby="dialog-title"
    >
      <div className="modal-head">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-button" onClick={close} aria-label="关闭">
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Research({
  mode,
  work,
  update,
  complete,
  start,
  notify,
  copy,
  sendRepair,
  saved,
  toggleSave,
}: {
  mode: Mode;
  work: Workspace;
  update: (v: Workspace) => void;
  complete: (v: Workspace) => void;
  start: (m: Mode, id?: string) => void;
  notify: (s: string) => void;
  copy: (s: string) => void;
  sendRepair: (text: string) => void;
  saved: string[];
  toggleSave: (s: string) => void;
}) {
  const w =
      work.mode === mode
        ? work
        : { ...empty, mode, caseId: mode === "reason" ? "B" : "lab-fatal" },
    reason = mode === "reason";
  const c =
      (w.caseId === "custom" ? w.custom : REASON_CASES.find((x) => x.id === w.caseId)) ||
      REASON_CASES[1],
    l = LAB_SCRIPTS.find((x) => x.id === w.caseId) || LAB_SCRIPTS[1],
    review = reviewLab(l);
  const [error, setError] = useState(""),
    [inputMode, setInputMode] = useState("text"),
    [edge, setEdge] = useState<number | null>(null),
    [progress, setProgress] = useState(0),
    [zoom, setZoom] = useState(1);
  const [drafts, setDrafts] = useStored<Record<string, LabStep[]>>(
    "causalab-step-drafts-v2",
    {},
  );
  const draftSteps = drafts[l.id] || l.steps;
  function setDraftSteps(fn: (prev: LabStep[]) => LabStep[]) {
    setDrafts((p) => ({ ...p, [l.id]: fn(p[l.id] || l.steps) }));
  }
  const stages = reason ? reasonStages : verifyStages,
    stage = w.stage;
  useEffect(() => {
    document.getElementById("main")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    setProgress(0);
    if (stage !== 2) return;
    const timer = setInterval(
      () => setProgress((p) => Math.min(p + 1, reason ? 4 : 6)),
      420,
    );
    return () => clearInterval(timer);
  }, [stage, reason, w.caseId]);
  const patch = (v: Partial<Workspace>) => update({ ...w, ...v });
  function next() {
    const nextWork = { ...w, stage: stage + 1 };
    if (nextWork.stage === stages.length - 1) complete(nextWork);
    else update(nextWork);
  }
  async function submit() {
    setError("");
    if (!reason) {
      const lc = LAB_SCRIPTS.find((x) => x.planText.trim() === w.text.trim());
      if (!lc) {
        setError("这段方案未匹配预设剧本。方案校验请从下方三个案例进入；自由文本请用实验方案自检。");
        return;
      }
      patch({ caseId: lc.id, stage: 1, labels: [], boundary: "", custom: undefined });
      return;
    }
    const rc = matchReason(w.text);
    if (rc) {
      patch({
        caseId: rc.id,
        stage: 1,
        labels: rc.nodes,
        boundary: rc.boundary,
        custom: undefined,
      });
      return;
    }
    const drafted = await requestDraft(w.text);
    if (!drafted) {
      setError("这句话还拆不出至少两个环节。可以写成「通过……从而……」，或点下方案例。");
      return;
    }
    patch({
      caseId: "custom",
      stage: 1,
      labels: drafted.nodes,
      boundary: drafted.boundary,
      custom: drafted,
    });
  }
  async function readModel() {
    setError("");
    const result = await requestReasonModel(w.text, loadModelSettings());
    if (!result.ok || !result.case) {
      setError(result.error || "这句话还拆不出至少两个环节。可以写成「通过……从而……」，或点下方案例。");
      return;
    }
    patch({
      caseId: result.case.id,
      stage: 1,
      labels: result.case.nodes,
      boundary: result.case.boundary,
      custom: result.case.id === "custom" ? result.case : undefined,
    });
    if (result.source === "rules" && result.note) setError(result.note);
  }
  const reportText = reason
    ? `实验明鉴假设逻辑推演报告\n${w.text}\n链路完整度：${c.score}%（按已核对论文的实验类型计算，不是当场检索）\n${c.conclusion}\n${w.labels.join(" → ")}\n适用边界：${w.boundary}\n${c.states.map((s, i) => `${w.labels[i]} → ${w.labels[i + 1]}：${STATE_LABEL[s]}\n${(c.edges[i] || []).map((p) => `${p.source}。${p.summary}`).join("\n")}`).join("\n")}${c.directState ? `\n直接试验 ${w.labels[0]} → ${w.labels[w.labels.length - 1]}：${STATE_LABEL[c.directState]}\n${(c.directRing || []).map((p) => `${p.source}。${p.summary}`).join("\n")}` : ""}\n缺口：${c.gap}\n建议：${c.suggestion}`
    : `实验明鉴实验方案校验报告\n${w.text}\n${review.headline}\n${review.rules.map((r) => `${r.id} ${r.name}：${r.status === "pass" ? "通过" : r.severity === "fatal" ? "致命缺陷" : "风险提示"}\n${r.finding}\n${r.suggestion || ""}`).join("\n\n")}`;
  async function exportDoc() {
    try {
      await exportReport(
        reason ? "实验明鉴因果链报告" : "实验明鉴方案校验报告",
        reportText,
      );
      notify("Word 报告已导出");
    } catch {
      notify("导出失败，请使用复制报告保留结果");
    }
  }
  return (
    <div className={reason ? "research reason" : "research verify"}>
      <PageTitle
        eyebrow={reason ? "HYPOTHESIS REASONING" : "EXPERIMENT REVIEW"}
        title={reason ? "假设逻辑推演" : "实验方案校验"}
        text={
          reason
            ? "把机制假设拆成因果链，逐环检查支持与缺口。"
            : "逐步审视实验设计，找到阻断结论的缺陷与可补充的动作。"
        }
      />
      <nav className="stepper" aria-label="分析步骤">
        {stages.map((s, i) => (
          <button
            key={s}
            className={i === stage ? "current" : i < stage ? "done" : ""}
            disabled={i > stage}
            aria-current={stage === i ? "step" : undefined}
            onClick={() => patch({ stage: i })}
          >
            <span>{i < stage ? <Icon name="check" size={15} /> : i + 1}</span>
            {s}
          </button>
        ))}
      </nav>
      {stage === 0 && (
        <div className="input-layout">
          <section className="panel input-panel">
            <div className="panel-heading">
              <span className="engine-icon">
                <Icon name={reason ? "network" : "flask"} />
              </span>
              <div>
                <h2>{reason ? "描述你的科研假设" : "录入你的实验方案"}</h2>
                <p>
                  {reason
                    ? "建议包含：干预因素、作用机制和预期表型。"
                    : "包含：操作、对象、检测指标与预期结果。"}
                </p>
              </div>
            </div>
            {!reason && (
              <div className="tabs">
                <button
                  className={inputMode === "text" ? "selected" : ""}
                  onClick={() => setInputMode("text")}
                >
                  粘贴方案
                </button>
                <button
                  className={inputMode === "steps" ? "selected" : ""}
                  onClick={() => setInputMode("steps")}
                >
                  分步表单
                </button>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <label htmlFor="research-input">
                {reason ? "研究假设" : "实验方案"}{" "}
                <span className="required">*</span>
              </label>
              {!reason && inputMode === "steps" && (
                <>
                  <p className="field-help">
                    先选一个下方案例，再编辑步骤。编辑结果可导出草稿，规则演示使用原始预设方案。
                  </p>
                  <div className="step-editor">
                    {draftSteps.map((s, i) => (
                      <details key={s.id} open={i === 0}>
                        <summary>
                          步骤 {i + 1} · {s.name}
                        </summary>
                        {(
                          ["action", "subject", "readout", "expected"] as const
                        ).map((key, k) => (
                          <label key={key}>
                            {["操作", "对象", "检测指标", "预期结果"][k]}
                            <input
                              value={s[key]}
                              onChange={(e) =>
                                setDraftSteps((prev) =>
                                  prev.map((x, n) =>
                                    n === i
                                      ? { ...x, [key]: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            />
                          </label>
                        ))}
                      </details>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      download(
                        "实验方案草稿.txt",
                        draftSteps
                          .map(
                            (s, i) =>
                              `步骤 ${i + 1}\n${s.action}\n对象：${s.subject}\n检测指标：${s.readout}\n预期结果：${s.expected}`,
                          )
                          .join("\n\n"),
                      );
                      notify("已导出编辑后的步骤草稿");
                    }}
                  >
                    导出当前步骤草稿
                  </button>
                  <p className="field-help">下方为参与规则演示的原始方案。</p>
                </>
              )}
              <textarea
                id="research-input"
                name="research-input"
                value={w.text}
                onChange={(e) => {
                  patch({ text: e.target.value });
                  setError("");
                }}
                placeholder={
                  reason
                    ? "例如：上调 miR-34，通过降低 Bcl-2、促进细胞凋亡，逆转胰腺癌化疗耐药。"
                    : "粘贴包含分组、操作、取样时间和检测方法的实验方案，或选用下方预设案例。"
                }
                rows={!reason && inputMode === "steps" ? 3 : 7}
                maxLength={reason ? 8000 : 6000}
                required
                aria-describedby="input-hint"
              />
              <div className="input-meta">
                <span id="input-hint">内容仅保存在当前浏览器</span>
                <span>{w.text.length} / {reason ? 8000 : 6000}</span>
              </div>
              {reason && <ModelKeyBox />}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <div className="input-bottom">
                <span>
                  <Icon name="shield" size={16} />
                  {reason
                    ? "只查因果逻辑，不查实验步骤"
                    : "按实验设计规则扫描，不生成实验计划"}
                </span>
                {reason && (
                  <button className="button white" type="button" onClick={() => void readModel()}>
                    用模型拆句
                  </button>
                )}
                <button
                  className={"button " + (reason ? "primary" : "green")}
                  type="submit"
                >
                  <Icon name="spark" size={17} />
                  {reason ? "开始拆解假设" : "结构化方案"}
                </button>
              </div>
            </form>
            <div className="examples-head">
              <b>没有现成内容？试试演示案例</b>
              <span>点击填入</span>
            </div>
            <div className="example-grid">
              {reason
                ? REASON_CASES.map((x) => (
                    <button
                      className={
                        "example " + (w.text === x.input ? "chosen" : "")
                      }
                      key={x.id}
                      onClick={() => {
                        start(mode, x.id);
                        setError("");
                      }}
                    >
                      <span
                        className={"badge " + caseTone(x.tag)}
                      >
                        {x.tag}
                      </span>
                      <b>{x.title}</b>
                      <small>
                        剧本 {x.id} · {x.score}% 完整度
                      </small>
                    </button>
                  ))
                : LAB_SCRIPTS.map((x, i) => (
                    <button
                      className={
                        "example " + (w.text === x.planText ? "chosen" : "")
                      }
                      key={x.id}
                      onClick={() => {
                        start(mode, x.id);
                        setError("");
                      }}
                    >
                      <span className={"badge " + (i ? "missing" : "direct")}>
                        {x.title}
                      </span>
                      <b>
                        {
                          [
                            "完整体内外方案",
                            "缺少对照与效率验证",
                            "指标与结论错位",
                          ][i]
                        }
                      </b>
                      <small>
                        剧本 {"DEF"[i]} · {x.steps.length} 个步骤
                      </small>
                    </button>
                  ))}
            </div>
          </section>
          <aside className="input-aside">
            <div className="panel tip-panel">
              <span className="tip-icon">
                <Icon name="spark" size={24} />
              </span>
              <h2>{reason ? "一个好问题，是推理的起点" : "先把步骤说清楚"}</h2>
              <p>
                {reason
                  ? "把“做了什么”“通过什么”“改变了什么”放进同一句话。"
                  : "明确每一步的操作、对象与读出，尤其是对照和效率验证。"}
              </p>
              <ul>
                {(reason
                  ? [
                      "干预因素：敲除、上调或药物处理",
                      "中介机制：蛋白、通路或信号变化",
                      "终点表型：增殖、耐药或代谢变化",
                    ]
                  : [
                      "对照组与回补组是否齐全",
                      "取样时序与机制窗口是否一致",
                      "检测指标是否够得着结论",
                    ]
                ).map((t) => (
                  <li key={t}>
                    <Icon name="check" size={16} />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="scope-note">
              <Icon name="help" size={18} />
              <div>
                <b>关于当前版本</b>
                <p>
                  四则假设使用已核对论文。一段话会先按因果顺序拆成环节，再交给模型对齐；模型返回的每个环节都必须出现在原文里。每一环先记为缺失，不会编造文献。
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
      {stage === 1 && (
        <section className="panel structure-panel">
          <div className="section-title">
            <div>
              <h2>
                {reason ? "先确认，系统读懂了什么" : "方案已经拆解为有序步骤"}
              </h2>
              <p className="subtext">
                {reason
                  ? c.id === "custom"
                    ? c.nodes.length > 3
                      ? `这段话拆成了 ${c.nodes.length} 个环节，按原文里的因果顺序排列。边上还没有论文。`
                      : "节点可以改。边上还没有论文，确认后每一环都是缺失，需要你从已核对目录里指定。"
                    : "节点名称与适用边界可编辑。预设剧本的论文和判定不会因为改名而改变。"
                  : "核对干预、对照、检测与分析节点，再进入六项规则扫描。"}
              </p>
            </div>
            <span className="badge direct">结构化完成</span>
          </div>
          <div className="original-input">{w.text}</div>
          {reason ? (
            <>
              <div className="node-edit-grid">
                {c.nodes.map((_, i) => (
                  <label key={i}>
                    <span className="field-role">
                      {i === 0
                        ? "干预手段 · 自变量"
                        : i === c.nodes.length - 1
                          ? "预期表型 · 因变量"
                          : "中介机制"}
                    </span>
                    <input
                      value={w.labels[i] ?? c.nodes[i]}
                      maxLength={40}
                      onChange={(e) =>
                        patch({
                          labels: c.nodes.map((n, k) =>
                            k === i ? e.target.value : (w.labels[k] ?? n),
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <label className="boundary-field">
                适用边界
                <input
                  value={w.boundary}
                  maxLength={100}
                  onChange={(e) => patch({ boundary: e.target.value })}
                />
              </label>
              {c.confound && (
                <div className="notice amber">
                  <Icon name="warning" />
                  识别到潜在混杂因素：{c.confound}。它不是已证实的因果节点。
                </div>
              )}
            </>
          ) : (
            <StepsTable script={l} />
          )}
          <div className="bottom-actions">
            <button
              className="button white"
              onClick={() => patch({ stage: 0 })}
            >
              返回修改
            </button>
            <button
              className={"button " + (reason ? "primary" : "green")}
              onClick={() => {
                if (reason && w.labels.some((s) => !s.trim())) {
                  notify("请填写所有节点名称");
                  return;
                }
                next();
              }}
            >
              {reason ? "确认节点，开始推演" : "确认步骤，执行扫描"}
            </button>
          </div>
        </section>
      )}
      {stage === 2 && (
        <>
          <div className="section-title">
            <div>
              <h2>
                {progress < (reason ? 4 : 6)
                  ? reason
                    ? "正在构建证据链路"
                    : "正在逐条执行校验规则"
                  : reason
                    ? "链路推演完成"
                    : "六项规则扫描完成"}
              </h2>
              <p className="subtext">
                {reason
                  ? "颜色按已核对论文计算。间接证据保持黄色，直接试验没接上的一环单独标出。"
                  : "根据所选方案的结构化事实，计算每条规则的命中结果。"}
              </p>
            </div>
            <button
              className="button white"
              onClick={() => setProgress(reason ? 4 : 6)}
            >
              跳过动画
            </button>
          </div>
          {reason ? (
            <>
              <Graph
                c={c}
                labels={w.labels}
                boundary={w.boundary}
                onEdge={setEdge}
                progress={progress}
                zoom={zoom}
                setZoom={setZoom}
              />
              <div className="panel log-panel">
                <b>链路构建日志</b>
                {c.states.slice(0, Math.min(progress, c.states.length)).map((s, i) => (
                  <p key={i}>
                    <span className={"badge " + s}>{STATE_LABEL[s]}</span>
                    {w.labels[i]} → {w.labels[i + 1]}
                    <small>
                      {s === "missing"
                        ? "未配置直接证据，保留断点"
                        : s === "indirect"
                          ? "只有间接或相关性支持，不能判为因果"
                          : "这一环有干预性证据"}
                    </small>
                  </p>
                ))}
                {c.directState && progress >= c.states.length && (
                  <p>
                    <span className={"badge " + c.directState}>{STATE_LABEL[c.directState]}</span>
                    直接试验 {w.labels[0]} → {w.labels[w.labels.length - 1]}
                    <small>线性各环成立，不能代替这一环。</small>
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="scan-layout">
              <div className="panel rule-list">
                {review.rules.map((r, i) => (
                  <article
                    key={r.id}
                    className={i < progress ? "revealed" : ""}
                  >
                    <span className="rule-id">{r.id}</span>
                    <div>
                      <h3>{r.name}</h3>
                      <p>{i < progress ? r.finding : r.question}</p>
                    </div>
                    <span
                      className={
                        "badge " +
                        (i >= progress
                          ? "waiting"
                          : r.status === "pass"
                            ? "direct"
                            : r.severity === "fatal"
                              ? "missing"
                              : "indirect")
                      }
                    >
                      {i >= progress
                        ? "待扫描"
                        : r.status === "pass"
                          ? "通过"
                          : r.severity === "fatal"
                            ? "致命缺陷"
                            : "风险提示"}
                    </span>
                  </article>
                ))}
              </div>
              <aside className="panel scan-summary">
                <Icon name="shield" size={35} />
                <h2>规则扫描概览</h2>
                <strong>
                  {
                    review.rules
                      .slice(0, progress)
                      .filter((r) => r.status === "hit").length
                  }
                  <small> 项问题</small>
                </strong>
                <p>已完成 {progress} / 6 项检查</p>
                <progress max="6" value={progress} aria-label="规则扫描进度" />
                <div className="notice">
                  致命缺陷会阻断结论；风险提示需要补充说明。
                </div>
              </aside>
            </div>
          )}
          <div className="bottom-actions">
            <button
              className="button white"
              onClick={() => patch({ stage: 1 })}
            >
              返回结构化结果
            </button>
            <button
              className={"button " + (reason ? "primary" : "green")}
              disabled={progress < (reason ? 4 : 6)}
              onClick={next}
            >
              {reason ? "查看推演报告" : "查看时序流程图"}
            </button>
          </div>
        </>
      )}
      {!reason && stage === 3 && (
        <section className="panel">
          <div className="section-title">
            <div>
              <h2>沿着时间，检查每一次因果跳跃</h2>
              <p className="subtext">
                上方为操作步骤，下方为检测读出。横向滚动查看全部流程。
              </p>
            </div>
            <span
              className={"badge " + (review.gaps.length ? "missing" : "direct")}
            >
              {review.gaps.length} 处断点
            </span>
          </div>
          <div
            className="timeline-scroll"
            tabIndex={0}
            role="region"
            aria-label="实验时序图，可左右滚动"
          >
            <div className="swimlane">
              <div className="lane-label">实验操作</div>
              <div className="flow-nodes">
                {l.steps.map((s, i) => (
                  <div
                    key={s.id}
                    className={
                      "flow-node " +
                      (review.marks.some((m) => m.stepId === s.id) ||
                      review.gaps.some((g) => g.fromOrder === s.order)
                        ? "has-gap"
                        : "")
                    }
                  >
                    <small>步骤 {i + 1}</small>
                    <h3>{s.name}</h3>
                    <p>{s.action}</p>
                    <span className="badge waiting">
                      {
                        {
                          intervention: "干预",
                          control: "对照",
                          readout: "检测",
                          analysis: "分析",
                        }[s.role]
                      }
                    </span>
                  </div>
                ))}
              </div>
              <div className="lane-label">检测读出</div>
              <div className="flow-nodes">
                {l.steps.map((s) => (
                  <div key={s.id} className="readout-node">
                    <b>{s.readout}</b>
                    <p>{s.expected}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {review.gaps.map((g) => (
            <div className="notice red gap-notice" key={g.fromOrder}>
              <Icon name="warning" />
              <div>
                <b>
                  断点：步骤 {g.fromOrder}「{g.fromName}」到步骤 {g.toOrder}「
                  {g.toName}」
                </b>
                <p>{g.note}</p>
              </div>
            </div>
          ))}
          {review.marks.map((m) => (
            <div className="notice amber" key={m.stepId}>
              {m.text.replace(/！！！\s*/g, "")}
            </div>
          ))}
          <div className="bottom-actions">
            <button
              className="button white"
              onClick={() => patch({ stage: 2 })}
            >
              返回规则扫描
            </button>
            <button className="button green" onClick={next}>
              生成校验报告
            </button>
          </div>
        </section>
      )}
      {stage === stages.length - 1 && (
        <>
          <div
            className={
              "result-banner " +
              (reason
                ? c.tag === "完整链路"
                  ? "success"
                  : c.tag === "混杂警示" || c.tag === "含间接证据"
                    ? "caution"
                    : "danger"
                : review.fatals.length
                  ? "danger"
                  : "success")
            }
          >
            <div className="result-symbol">
              <Icon
                name={
                  reason ? (c.tag === "完整链路" ? "check" : "warning")
                    : review.fatals.length
                      ? "warning"
                      : "check"
                }
                size={30}
              />
            </div>
            <div>
              <span className="eyebrow">
                {reason ? "REASONING RESULT" : "REVIEW RESULT"}
              </span>
              <h2>{reason ? c.tag : review.verdictLabel}</h2>
              <p>{reason ? c.conclusion : review.headline}</p>
            </div>
            <div className="score">
              <strong>
                {reason ? c.score : review.fatals.length}
                <small>{reason ? "%" : " 项"}</small>
              </strong>
              <span>{reason ? "剧本完整度" : "致命缺陷"}</span>
            </div>
          </div>
          <div className="section-title">
            <h2>{reason ? "因果链与证据状态" : "校验结果与补充动作"}</h2>
            <div className="toolbar">
              <button className="button white" onClick={() => copy(reportText)}>
                <Icon name="copy" size={16} />
                复制报告
              </button>
              <button className="button primary" onClick={exportDoc}>
                <Icon name="download" size={16} />
                导出 Word
              </button>
            </div>
          </div>
          {reason ? (
            <>
              <Graph
                c={c}
                labels={w.labels}
                boundary={w.boundary}
                onEdge={setEdge}
                progress={4}
                zoom={zoom}
                setZoom={setZoom}
              />
              <div className="result-columns">
                <section className="panel">
                  <h2>
                    <Icon name="book" />
                    支持与证据
                  </h2>
                  <p className="subtext">
                    每条边上的论文都来自已核对目录。自定义假设在指定之前没有论文。
                  </p>
                  {c.states.map((s, i) => (
                    <button
                      className="evidence-row"
                      key={i}
                      onClick={() => setEdge(i)}
                    >
                      <span className={"status-mark " + s}>
                        {s === "direct" ? "✓" : s === "indirect" ? "~" : "!"}
                      </span>
                      <span>
                        <b>
                          {w.labels[i]} → {w.labels[i + 1]}
                        </b>
                        <small>{STATE_LABEL[s]} · 点击查看证据要求</small>
                      </span>
                      <Icon name="chevron" size={16} />
                    </button>
                  ))}
                  {c.directState && (
                    <button className="evidence-row" onClick={() => setEdge(-1)}>
                      <span className={"status-mark " + c.directState}>
                        {c.directState === "direct" ? "✓" : c.directState === "indirect" ? "~" : "!"}
                      </span>
                      <span>
                        <b>
                          {w.labels[0]} → {w.labels[w.labels.length - 1]}
                        </b>
                        <small>直接试验 · {STATE_LABEL[c.directState]} · 点击查看</small>
                      </span>
                      <Icon name="chevron" size={16} />
                    </button>
                  )}
                </section>
                <section className="panel gap-panel">
                  <h2>
                    <Icon name="warning" />
                    缺失环节与下一步
                  </h2>
                  <p>{c.gap}</p>
                  <div className="suggestion">
                    <b>建议补充</b>
                    <p>{c.suggestion}</p>
                    {(c.states.includes("missing") || c.directState === "missing") && (
                      <button
                        className="button primary"
                        onClick={() => sendRepair(repairDraft(c))}
                      >
                        把这一环送去方案自检
                      </button>
                    )}
                    <button
                      className="text-button"
                      onClick={() => copy(c.suggestion)}
                    >
                      <Icon name="copy" size={16} />
                      复制补链建议
                    </button>
                  </div>
                  <small>完整度按论文的实验类型计算，不代表科研结论置信度。</small>
                </section>
              </div>
            </>
          ) : (
            <div className="report-columns">
              {["致命缺陷", "风险提示", "建议补充动作"].map((heading, n) => {
                const items =
                    n === 0
                      ? review.fatals
                      : n === 1
                        ? review.risks
                        : review.rules.filter((r) => r.suggestion),
                  state = ["missing", "indirect", "direct"][n];
                return (
                  <section className="panel" key={heading}>
                    <h2>
                      <span className={"status-mark " + state}>
                        {n === 0 ? "!" : n === 1 ? "~" : "✓"}
                      </span>
                      {heading}
                      <small>{items.length}</small>
                    </h2>
                    {!items.length && (
                      <div className="quiet-empty">
                        <Icon name="check" />
                        本项未命中问题
                      </div>
                    )}
                    {items.map((r) => (
                      <article className={"report-item " + state} key={r.id}>
                        <span className={"badge " + state}>
                          {r.id} · {r.name}
                        </span>
                        <p>{n === 2 ? r.suggestion : r.finding}</p>
                        {n === 2 && (
                          <button
                            className="text-button"
                            onClick={() => copy(r.suggestion!)}
                          >
                            <Icon name="copy" size={15} />
                            复制建议
                          </button>
                        )}
                      </article>
                    ))}
                  </section>
                );
              })}
            </div>
          )}
          <div className="notice">
            <Icon name="help" size={18} />
            {reason
              ? "改节点名称不会重新核对论文。自定义链的颜色只在你指定证据类型后改变。"
              : "本报告依据预设方案的结构化事实与六条规则生成；通过规则检查不等同于证明生物学机制。"}
          </div>
          <div className="bottom-actions">
            <button
              className="button white"
              onClick={() => patch({ stage: reason ? 1 : 3 })}
            >
              返回{reason ? "节点确认" : "流程图"}
            </button>
            <button
              className={"button " + (reason ? "primary" : "green")}
              onClick={() => start(mode)}
            >
              <Icon name="plus" size={17} />
              新建{reason ? "假设推演" : "方案校验"}
            </button>
          </div>
        </>
      )}
      {edge !== null && (
        <Modal title="逐环证据核验" close={() => setEdge(null)} drawer>
          <span className={"badge " + (edge < 0 ? c.directState : c.states[edge])}>
            {STATE_LABEL[(edge < 0 ? c.directState : c.states[edge]) || "missing"]}
          </span>
          <h3 className="drawer-chain">
            {edge < 0
              ? `${w.labels[0]} → ${w.labels[w.labels.length - 1]}`
              : `${w.labels[edge]} → ${w.labels[edge + 1]}`}
          </h3>
          <p className="subtext">
            {edge < 0
              ? "这一环是干预到最终表型的直接试验。线性各环成立，不能代替它。"
              : "颜色按这些论文的实验类型计算。这里不是当场检索，也没有 PMID 核验接口。"}
          </p>
          {(edge < 0 ? c.directRing || [] : c.edges[edge] || []).length === 0 ? (
            <p>这一环没有挂上能许可它的论文。</p>
          ) : (
            (edge < 0 ? c.directRing || [] : c.edges[edge]).map((paper) => (
              <article className="panel" key={paper.title + paper.summary}>
                <b>{paper.source}</b>
                <p>{paper.title}</p>
                <p>{paper.summary}</p>
                {paper.conclusion ? <p>可写出的结论：{paper.conclusion}</p> : null}
                <small>
                  {paper.experimentType === "interventional" ? "干预性实验" : "观察或相关"}
                  {paper.supports === false ? " · 不能把这一环接上" : ""}
                </small>
              </article>
            ))
          )}
          {c.id === "custom" && edge >= 0 && (
            <div className="suggestion">
              <b>从已核对论文里指定这一环</b>
              <p>指定只改变你选择的证据类型。系统不会判断这篇是不是在研究当前两个节点。</p>
              {paperCatalog().map((paper) => (
                <article className="panel" key={paper.source + paper.title}>
                  <b>{paper.source}</b>
                  <p>{paper.summary}</p>
                  <div className="actions">
                    {(
                      [
                        ["direct", "当作直接证据"],
                        ["indirect", "当作间接材料"],
                        ["missing", "挂上但这一环仍缺失"],
                      ] as const
                    ).map(([kind, label]) => (
                      <button
                        className="text-button"
                        key={kind}
                        onClick={() =>
                          void requestAssign(c, edge, paper, kind).then((next) => patch({ custom: next }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="suggestion">
            <b>下一步动作</b>
            <p>{c.suggestion}</p>
          </div>
          {(edge < 0 ? c.directState === "missing" : c.states[edge] === "missing") && (
            <button className="button primary full" onClick={() => sendRepair(repairDraft(c))}>
              把这一环送去方案自检
            </button>
          )}
          <button
            className="button primary full"
            onClick={() => toggleSave(edge < 0 ? `${c.id}-ring` : `${c.id}-${edge}`)}
          >
            <Icon name="book" size={17} />
            {saved.includes(edge < 0 ? `${c.id}-ring` : `${c.id}-${edge}`)
              ? "取消收藏"
              : "收藏证据核验卡"}
          </button>
        </Modal>
      )}
    </div>
  );
}
function StepsTable({ script }: { script: LabScript }) {
  return (
    <div className="table-scroll">
      <table className="steps-table">
        <thead>
          <tr>
            <th>步骤</th>
            <th>操作与对象</th>
            <th>检测指标</th>
            <th>预期结果</th>
            <th>节点类型</th>
          </tr>
        </thead>
        <tbody>
          {script.steps.map((s) => (
            <tr key={s.id}>
              <td>
                <b>{s.order.toString().padStart(2, "0")}</b>
                <p>{s.name}</p>
              </td>
              <td>
                {s.action}
                <small>{s.subject}</small>
              </td>
              <td>{s.readout}</td>
              <td>{s.expected}</td>
              <td>
                <span className="badge waiting">
                  {
                    {
                      intervention: "干预",
                      control: "对照",
                      readout: "检测",
                      analysis: "分析",
                    }[s.role]
                  }
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Graph({
  c,
  labels,
  boundary,
  onEdge,
  progress,
  zoom,
  setZoom,
}: {
  c: ReasonCase;
  labels: string[];
  boundary: string;
  onEdge: (i: number) => void;
  progress: number;
  zoom: number;
  setZoom: (n: number) => void;
}) {
  return (
    <section className="panel graph-panel">
      <div className="graph-heading">
        <span>
          <Icon name="network" size={18} />
          <b>因果链路图</b>
          <small>{boundary}</small>
        </span>
        <div className="zoom-controls">
          <button
            aria-label="缩小图谱"
            onClick={() => setZoom(Math.max(0.7, zoom - 0.1))}
          >
            −
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            aria-label="放大图谱"
            onClick={() => setZoom(Math.min(1.4, zoom + 0.1))}
          >
            +
          </button>
          <button aria-label="重置图谱缩放" onClick={() => setZoom(1)}>
            <Icon name="undo" size={15} />
          </button>
        </div>
      </div>
      <div
        className="graph-scroll"
        tabIndex={0}
        role="region"
        aria-label="因果图谱，可左右滚动"
      >
        <div className="graph-canvas" style={{ minWidth: Math.max(800, c.nodes.length * 230) * zoom }}>
          <div className="chain-nodes" style={{ transform: `scale(${zoom})` }}>
            {c.nodes.map((n, i) => (
              <div
                className={
                  "graph-unit " + (progress > i - 1 ? "shown" : "pending")
                }
                key={i}
              >
                <div className={"graph-node node-" + i}>
                    <span>
                    {i === 0 ? "干预因素" : i === c.nodes.length - 1 ? "预期表型" : "中介机制"}
                  </span>
                  <Icon
                    name={i === 0 ? "flask" : i === c.nodes.length - 1 ? "shield" : "network"}
                    size={25}
                  />
                  <b>{labels[i] || n}</b>
                </div>
                {i < c.nodes.length - 1 && (
                  <button
                    disabled={progress <= i}
                    className={"graph-edge " + c.states[i]}
                    onClick={() => onEdge(i)}
                    aria-label={`${labels[i] || n}到${labels[i + 1] || c.nodes[i + 1]}：${STATE_LABEL[c.states[i]]}，查看证据`}
                  >
                    <span>
                      {progress > i ? STATE_LABEL[c.states[i]] : "待挂载"}
                    </span>
                    <i />
                    <small>{progress > i ? "点击查看" : "构建中"}</small>
                  </button>
                )}
              </div>
            ))}
          </div>
          {c.confound && (
            <div className="confound-node">
              <Icon name="warning" size={18} />
              <b>{c.confound}</b>
              <span>潜在混杂 · 同时影响机制与终点</span>
            </div>
          )}
          {c.directState && (
            <button
              className={"graph-edge direct-ring " + c.directState}
              disabled={progress < c.states.length}
              onClick={() => onEdge(-1)}
            >
              直接试验 {labels[0] || c.nodes[0]} → {labels[labels.length - 1] || c.nodes[c.nodes.length - 1]}：
              {STATE_LABEL[c.directState]}
            </button>
          )}
        </div>
      </div>
      <div className="graph-legend">
        {Object.entries(STATE_LABEL).map(([s, label]) => (
          <span key={s}>
            <i className={s} />
            {label}
          </span>
        ))}
        <small>点击连线，查看核验卡片</small>
      </div>
    </section>
  );
}
function EvidenceLibrary({
  saved,
  toggle,
  start,
}: {
  saved: string[];
  toggle: (id: string) => void;
  start: (m: Mode, id?: string) => void;
}) {
  const [q, setQ] = useState("");
  const entries = saved
    .map((id) => {
      const ring = id.endsWith("-ring");
      const caseId = ring ? id.slice(0, -5) : id.slice(0, id.lastIndexOf("-"));
      const edge = ring ? -1 : Number(id.slice(id.lastIndexOf("-") + 1));
      return { id, c: REASON_CASES.find((x) => x.id === caseId), edge };
    })
    .filter(
      (x): x is { id: string; c: ReasonCase; edge: number } =>
        !!x.c && (x.edge === -1 ? !!x.c.directRing : x.edge >= 0 && x.edge < x.c.states.length),
    );
  const filtered = entries.filter((x) =>
    (x.c.title +
      (x.edge < 0
        ? x.c.nodes[0] + x.c.nodes[x.c.nodes.length - 1]
        : x.c.nodes[x.edge] + x.c.nodes[x.edge + 1]))
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        eyebrow="EVIDENCE LIBRARY"
        title="证据资料库"
        text="集中管理收藏的逐环核验卡片，让每个待核实的关系都有迹可循。"
      />
      <div className="notice amber">
        <Icon name="help" size={18} />
        收藏的是已核对剧本里的论文卡片。自定义假设的指定不会写进这份目录。尚未接入真实文献检索与论文证据自动核验；方案 PDF 文字提取请使用方案自检的本机服务版。
      </div>
      <div className="section-title">
        <h2>
          我的收藏 <span className="muted-tag">{entries.length}</span>
        </h2>
        <label className="search-field">
          <Icon name="search" size={18} />
          <input
            type="search"
            aria-label="搜索收藏证据"
            placeholder="搜索研究主题或节点"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>
      {filtered.length ? (
        <div className="library-grid">
          {filtered.map((x) => (
            <article className="panel library-card" key={x.id}>
              <span
                className={
                  "badge " + (x.edge < 0 ? x.c.directState || "missing" : x.c.states[x.edge])
                }
              >
                {STATE_LABEL[(x.edge < 0 ? x.c.directState : x.c.states[x.edge]) || "missing"]}
              </span>
              <h2>
                {x.edge < 0
                  ? `${x.c.nodes[0]} → ${x.c.nodes[x.c.nodes.length - 1]}`
                  : `${x.c.nodes[x.edge]} → ${x.c.nodes[x.edge + 1]}`}
              </h2>
              <p>
                {x.c.title} · DEMO-{x.c.id}-{x.edge + 1}
              </p>
              <div className="notice">
                {(x.edge < 0 ? x.c.directRing || [] : x.c.edges[x.edge] || [])
                  .map((paper) => paper.source)
                  .join("；") || "这一环没有可接上的论文"}
              </div>
              <div className="engine-bottom">
                <button
                  className="text-button"
                  onClick={() => start("reason", x.c.id)}
                >
                  打开关联假设
                </button>
                <button
                  className="icon-button"
                  aria-label="移除收藏"
                  onClick={() => toggle(x.id)}
                >
                  <Icon name="trash" />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          icon="book"
          title={q ? "没有找到匹配的卡片" : "把需要核验的证据，放在一起"}
          text={
            q
              ? "试试其他主题或节点名称。"
              : "在因果图中点击任意连线，收藏对应的证据核验卡片。"
          }
          action={() => start("reason", "B")}
          label="体验证据卡片"
        />
      )}
    </>
  );
}
function Guide({ start }: { start: (m: Mode, id?: string) => void }) {
  return (
    <>
      <PageTitle
        eyebrow="GETTING STARTED"
        title="把研究逻辑，讲清楚"
        text="一份适合开题、组会与项目演示的快速使用指南。"
      />
      <section className="panel guide-intro">
        <span className="pill purple">产品定位</span>
        <h2>面向生物湿实验的方案自检助手</h2>
        <div className="actions">
          <Link className="button primary" to="/audit">
            打开实验方案自检
          </Link>
        </div>
        <p>
          实验明鉴聚焦生物湿实验方案的设计自检：先确认分组、样本和检测信息，再定位问题，给出修改方向，并支持修改后复检。假设演示用四则已核对剧本：KRAS G12C 完整链路、miR-34 中间断链、PD-1 混杂、IDO1 直接试验未接上。
        </p>
      </section>
      <div className="section-title">
        <h2>一分钟演示路线</h2>
        <span>方案自检走五只小鼠；假设可另开 KRAS、miR-34、PD-1 或 IDO1</span>
      </div>
      <div className="guide-grid">
        {[
          [
            "5 秒",
            "从工作台开始",
            "打开实验方案自检，说明工具聚焦生物湿实验的设计缺口。",
          ],
          [
            "20 秒",
            "演示五只小鼠方案",
            "填入五只小鼠示例，核对分组与数量，确认原文中未设置对照和效率验证。",
          ],
          [
            "25 秒",
            "定位问题并修改复检",
            "查看设计矛盾、风险与待确认项。修正数量分配、对照与读出标签后复检，对比前后变化。",
          ],
          [
            "10 秒",
            "以补充动作收尾",
            "复制可写进方案的建议，导出报告，并说明原型的能力边界。",
          ],
        ].map(([time, title, text]) => (
          <article className="panel" key={time}>
            <span className="guide-time">{time}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <div className="actions">
        <button className="button primary" onClick={() => start("reason", "B")}>
          <Icon name="play" size={17} />
          开始 miR-34 断链演示
        </button>
        <button className="button white" onClick={() => start("reason", "D")}>
          开始 IDO1 直接试验演示
        </button>
        <button
          className="button green"
          onClick={() => start("verify", "lab-fatal")}
        >
          开始缺陷方案演示
        </button>
      </div>
      <section className="panel compare-panel">
        <h2>老师问：与直接使用 GPT 有什么区别？</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>比较维度</th>
                <th>一般聊天问答</th>
                <th>实验明鉴的交互设计</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["任务入口", "依赖提示词描述场景", "假设与方案独立分流"],
                [
                  "输出结构",
                  "通常以自然语言解释",
                  "结构化节点、三态边、可追踪断点",
                ],
                [
                  "证据不足",
                  "需要主动要求保留不确定性",
                  "缺失状态明确显示，禁止自动补全",
                ],
                [
                  "设计检查",
                  "需要逐项组织审查提示",
                  "八项设计自检，区分矛盾、风险、待确认；另有六规则演示",
                ],
                [
                  "当前能力",
                  "可处理开放文本，效果取决于模型与证据",
                  "支持自由方案预填、人工核对、八项规则自检与修改复检；机制图谱另用预设剧本",
                ],
              ].map((row) => (
                <tr key={row[0]}>
                  {row.map((t, i) => (
                    <td key={i}>{t}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="subtext">
          这些是工作流与输出约束的差异。四则假设剧本使用已核对的公开论文，边的颜色按实验类型计算。写不进剧本的句子只拆节点，环先全部空着，不会编出论文。
        </p>
      </section>
      <section className="panel boundaries">
        <h2>本次交付边界</h2>
        <div>
          <article>
            <h3>
              <Icon name="check" />
              已经可以体验
            </h3>
            <p>
              自由方案输入、关键信息确认、设计规则检查、三条改进方向、修改复检、报告导出和草稿保存；另有四则假设剧本和三则方案剧本。本机服务版支持文字层 PDF 导入、可选模型读取及接口检查，模型摘句仍需人工核对。
            </p>
          </article>
          <article>
            <h3>
              <Icon name="clock" />
              后续接入
            </h3>
            <p>
              扫描件 OCR、真实统计功效计算、PubMed 检索、论文证据自动核验、账号与团队协作尚未接入。可选模型不等于已完成通用语义证明；本轮真实供应商联调与浏览器视觉验收仍待完成。
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
