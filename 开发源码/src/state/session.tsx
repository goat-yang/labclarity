import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { evaluateScript, resolveScript } from "../domain/engine";
import { scriptById } from "../domain/scripts";
import type { Analysis } from "../domain/types";

const STORAGE_KEY = "zhengge-m1";

interface SessionValue {
  text: string;
  scriptId: string | null;
  confirmed: boolean;
  analysis: Analysis | null;
  submit: (text: string, explicitId?: string) => void;
  confirmNodes: () => void;
  reset: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

interface Stored {
  text: string;
  scriptId: string | null;
  confirmed: boolean;
}

const EMPTY: Stored = { text: "", scriptId: null, confirmed: false };

function load(): Stored {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    return {
      text: typeof parsed.text === "string" ? parsed.text : "",
      scriptId: typeof parsed.scriptId === "string" ? parsed.scriptId : null,
      confirmed: Boolean(parsed.confirmed),
    };
  } catch {
    return EMPTY;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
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

  const analysis = useMemo(() => {
    const script = state.scriptId ? scriptById(state.scriptId) : null;
    return script ? evaluateScript(script) : null;
  }, [state.scriptId]);

  const value = useMemo<SessionValue>(
    () => ({
      ...state,
      analysis,
      submit: (text: string, explicitId?: string) => {
        const script = resolveScript(text, explicitId);
        setState({ text, scriptId: script?.id ?? null, confirmed: false });
      },
      confirmNodes: () => setState((current) => ({ ...current, confirmed: true })),
      reset: () => setState(EMPTY),
    }),
    [analysis, state],
  );

  if (!hydrated) {
    return (
      <div className="boot" aria-busy="true">
        <span className="seal">证</span>
      </div>
    );
  }

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider 缺失");
  return value;
}
