import { useEffect, useRef, useState } from "react";
import { TestCases } from "../types";
import { createTestCase } from "./createTestCase";
import { caseSnapshot } from "./pasteSnapshot";
import { PasteSuggestion, smartPasteKey } from "./smartPaste";
import { queueSnapshot, tabHandle } from "./tabHandles";

interface Props {
  directed: boolean;
  testCaseNumber: number;
  setTestCaseNumber: React.Dispatch<React.SetStateAction<number>>;
  setTestCases: React.Dispatch<React.SetStateAction<TestCases>>;
  setTabs: React.Dispatch<React.SetStateAction<number[]>>;
  setCurrentId: React.Dispatch<React.SetStateAction<number>>;
}

interface Pending {
  id: number;
  suggestion: PasteSuggestion;
}

const SHOW_MS = 15000;
const DONE_MS = 2500;

// NOTE: after a paste into the edge list that looks like a contest input
// ("n m" header, tree, parent array, t tests ...), offers to turn it into
// the graph (see smartPaste). Enter applies and Esc dismisses, but only as the
// very next key: any other key or click puts them back to normal, so typing
// is never hijacked. GraphInput sends "smartpaste" and "smartpastedismiss".
export function SmartPasteHint(props: Props) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [armed, setArmed] = useState<boolean>(false);
  const [done, setDone] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const latest = useRef(props);
  latest.current = props;

  const hide = () => {
    setPending(null);
    setArmed(false);
  };

  useEffect(() => {
    const onPaste = (e: Event) => {
      const d = (e as CustomEvent<{
        id: number;
        suggestion: PasteSuggestion | null;
      }>).detail;
      setDone(null);
      if (d.suggestion === null) {
        hide();
        return;
      }
      setPending({ id: d.id, suggestion: d.suggestion });
      setArmed(true);
    };
    window.addEventListener("smartpaste", onPaste);
    window.addEventListener("smartpastedismiss", hide);
    return () => {
      window.removeEventListener("smartpaste", onPaste);
      window.removeEventListener("smartpastedismiss", hide);
    };
  }, []);

  // NOTE: goes away by itself
  useEffect(() => {
    if (pending === null) return;
    const timer = setTimeout(hide, SHOW_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  useEffect(() => {
    if (done === null) return;
    const timer = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const apply = () => {
    if (pending === null) return;
    const p = latest.current;
    const handle = tabHandle(pending.id);
    hide();
    if (handle === undefined) return;
    const { cases, directed } = pending.suggestion;
    const asDirected = p.directed || directed;

    // NOTE: the first test goes into this tab (undoable)
    handle.restore(caseSnapshot(cases[0], asDirected));

    // NOTE: the others become tabs right after it; each new tab starts from a
    // queued snapshot, the way a duplicate does
    const rest = cases.slice(1);
    const fresh = rest.map((_, i) => p.testCaseNumber + i + 1);
    rest.forEach((c, i) => {
      queueSnapshot(fresh[i], caseSnapshot(c, asDirected));
      createTestCase(
        p.testCaseNumber + i,
        p.setTestCaseNumber,
        p.setTestCases,
        p.setTabs,
        p.setCurrentId,
        undefined,
        undefined,
        c.format,
      );
    });
    if (rest.length > 0) {
      p.setTabs((tabs) => {
        const moved = new Set(fresh);
        const others = tabs.filter((t) => !moved.has(t));
        others.splice(others.indexOf(pending.id) + 1, 0, ...fresh);
        return others;
      });
      p.setCurrentId(pending.id);
    }
    setDone(
      rest.length > 0
        ? `Applied · ${cases.length} testcases`
        : "Applied · Ctrl+Z to undo",
    );
  };
  const applyRef = useRef(apply);
  applyRef.current = apply;

  // NOTE: Enter / Esc, only while armed (see smartPasteKey)
  useEffect(() => {
    if (pending === null || !armed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const action = smartPasteKey(
        e.key,
        true,
        e.ctrlKey || e.metaKey || e.altKey || e.shiftKey,
      );
      if (action === "apply" || action === "dismiss") {
        e.preventDefault();
        e.stopPropagation();
        if (action === "apply") applyRef.current();
        else hide();
      } else if (action === "disarm") {
        setArmed(false);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setArmed(false);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onDown, true);
    };
  }, [pending, armed]);

  const box =
    "fixed bottom-4 right-4 z-[90] font-jetbrains flex items-center gap-2 " +
    "border-2 rounded-lg bg-block shadow-shadow shadow border-border px-3 " +
    "py-1.5 text-xs max-w-[90%]";

  if (pending === null) {
    return done === null ? (
      <></>
    ) : (
      <div role="status" className={box}>
        {done}
      </div>
    );
  }

  const key = (k: string) =>
    armed ? (
      <kbd className="font-semibold border border-border rounded px-1 ml-1">
        {k}
      </kbd>
    ) : (
      <></>
    );

  return (
    <div ref={boxRef} role="status" className={box}>
      <span>
        Looks like <b>{pending.suggestion.summary}</b>
      </span>
      <button
        className="bg-randomize hover:bg-randomize-hover rounded-md px-2 py-0.5
          whitespace-nowrap"
        onClick={apply}
      >
        Apply{key("Enter")}
      </button>
      <button
        className="bg-clear-normal hover:bg-clear-hover rounded-md px-2 py-0.5
          whitespace-nowrap"
        aria-label="Dismiss"
        onClick={hide}
      >
        ✕{key("Esc")}
      </button>
    </div>
  );
}
