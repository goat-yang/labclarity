import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useLab } from "../state/lab-session";
import { useSession } from "../state/session";

const STEPS = [
  { id: "assume", label: "输入", to: "/assume" },
  { id: "read", label: "拆解", to: "/read" },
  { id: "chain", label: "链路", to: "/chain" },
];

const LAB_STEPS = [
  { id: "input", label: "输入", to: "/verify" },
  { id: "steps", label: "拆解", to: "/verify/steps" },
  { id: "scan", label: "扫描", to: "/verify/scan" },
  { id: "flow", label: "流程", to: "/verify/flow" },
  { id: "report", label: "报告", to: "/verify/report" },
];

export function Shell() {
  const location = useLocation();
  const reduce = useReducedMotion();
  const { text, confirmed, scriptId } = useSession();
  const lab = useLab();
  const labMode = location.pathname.startsWith("/verify");
  const step = labMode ? labStep(location.pathname) : activeStep(location.pathname);
  const enabled: Record<string, boolean> = labMode
    ? {
        input: true,
        steps: lab.text.trim().length > 0,
        scan: lab.structured && Boolean(lab.scriptId),
        flow: lab.scanned && Boolean(lab.scriptId),
        report: lab.scanned && Boolean(lab.scriptId),
      }
    : {
        assume: true,
        read: text.trim().length > 0,
        chain: confirmed && Boolean(scriptId),
      };
  const steps = labMode ? LAB_STEPS : STEPS;

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="seal">证</span>
          <span>
            <strong>实验明鉴</strong>
            <small>想法和方案，分开查</small>
          </span>
        </Link>
        {step ? (
          <nav className="steps" aria-label="审查步骤">
            {steps.map((item, index) => {
              const on = item.id === step;
              const can = enabled[item.id as keyof typeof enabled];
              const body = (
                <>
                  <span>{index + 1}</span>
                  {item.label}
                </>
              );
              return can ? (
                <Link key={item.id} to={item.to} className={on ? "step on" : "step"} aria-current={on ? "step" : undefined}>
                  {body}
                </Link>
              ) : (
                <span key={item.id} className="step off">
                  {body}
                </span>
              );
            })}
          </nav>
        ) : (
          <p className="top-note">{labMode ? "步骤接不上，就停在跳过的地方。" : "证据不够，就停在断点上。"}</p>
        )}
      </header>
      <AnimatePresence mode="wait">
        <motion.main
          key={location.pathname}
          className="stage-page"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -10 }}
          transition={{ duration: reduce ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.main>
      </AnimatePresence>
    </div>
  );
}

function labStep(pathname: string): string {
  if (pathname.startsWith("/verify/report")) return "report";
  if (pathname.startsWith("/verify/flow")) return "flow";
  if (pathname.startsWith("/verify/scan")) return "scan";
  if (pathname.startsWith("/verify/steps")) return "steps";
  if (pathname.startsWith("/verify")) return "input";
  return "";
}

function activeStep(pathname: string): string {
  if (pathname.startsWith("/chain") || pathname.startsWith("/edge") || pathname.startsWith("/repair")) {
    return "chain";
  }
  if (pathname.startsWith("/read")) return "read";
  if (pathname.startsWith("/assume")) return "assume";
  return "";
}
