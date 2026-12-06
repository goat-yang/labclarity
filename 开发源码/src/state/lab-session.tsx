import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { resolveLab, reviewLab } from "../domain/lab-engine";
import { labById } from "../domain/lab-scripts";
import type { LabReview } from "../domain/lab-types";

const STORAGE_KEY = "zhengge-m1-lab";

interface Stored {
  text: string;
  scriptId: string | null;
  structured: boolean;
  scanned: boolean;
}

interface LabSessionValue extends Stored {
  review: LabReview | null;
  submit: (text: string, explicitId?: string) => void;
  confirmSteps: () => void;
  finishScan: () => void;
  reset: () => void;
}

const LabContext = createContext<LabSessionValue | null>(null);
const EMPTY: Stored = { text: "", scriptId: null, structured: false, scanned: false };

function load(): Stored {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    return {
      text: typeof parsed.text === "string" ? parsed.text : "",
      scriptId: typeof parsed.scriptId === "string" ? parsed.scriptId : null,
      structured: Boolean(parsed.structured),
      scanned: Boolean(parsed.scanned),
    };
  } catch {
    return EMPTY;
  }
}

export function LabProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>(EMPTY);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [hydrated, state]);

  const review = useMemo(() => {
    const script = state.scriptId ? labById(state.scriptId) : null;
    return script ? reviewLab(script) : null;
  }, [state.scriptId]);

  const value = useMemo<LabSessionValue>(
    () => ({
      ...state,
      review,
      submit: (text, explicitId) => {
        const script = resolveLab(text, explicitId);
        setState({ text, scriptId: script?.id ?? null, structured: false, scanned: false });
      },
      confirmSteps: () => setState((current) => ({ ...current, structured: true, scanned: false })),
      finishScan: () => setState((current) => ({ ...current, scanned: true })),
      reset: () => setState(EMPTY),
    }),
    [review, state],
  );

  if (!hydrated) {
    return (
      <div className="boot" aria-busy="true">
        <span className="seal">证</span>
      </div>
    );
  }

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

export function useLab(): LabSessionValue {
  const value = useContext(LabContext);
  if (!value) throw new Error("LabProvider 缺失");
  return value;
}
