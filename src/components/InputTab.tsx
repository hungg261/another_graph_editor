import { TestCases } from "../types";
import { useRef, useState } from "react";

interface Props {
  key: number;
  tabId: number;
  positionIdx: number;
  currentId: number;
  tabs: number[];
  setTabs: React.Dispatch<React.SetStateAction<number[]>>;
  setCurrentId: React.Dispatch<React.SetStateAction<number>>;
  setTestCases: React.Dispatch<React.SetStateAction<TestCases>>;
  hidden: boolean;
  setHiddenTabs: React.Dispatch<React.SetStateAction<Set<number>>>;
  onDuplicate: (tabId: number) => void;
}

export function InputTab({
  tabId,
  positionIdx,
  currentId,
  tabs,
  setTabs,
  setCurrentId,
  setTestCases,
  hidden,
  setHiddenTabs,
  onDuplicate,
}: Props) {
  const [isHoveredMain, setIsHoveredMain] = useState<boolean>(false);
  const [isHoveredSide, setIsHoveredSide] = useState<boolean>(false);

  // NOTE: the corner buttons appear at once; only hiding waits a moment, so
  // the pointer can cross the gap to them without them vanishing (and coming
  // back into the tab cancels a pending hide)
  const hideTimer = useRef<number | undefined>(undefined);
  const showMain = () => {
    window.clearTimeout(hideTimer.current);
    setIsHoveredMain(true);
  };
  const hideMain = () => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setIsHoveredMain(false), 150);
  };

  return (
    <div className="relative">
      <button
        className={
          currentId === tabId
            ? `w-7 h-7 border-2 border-clear-normal duration-150 ease-in-out
              transition hover:rounded-3xl bg-clear-hover hover:bg-clear-active
              rounded-md px-2 py-1 inline-flex items-center justify-center
              active:bg-tab-active font-semibold`
            : `w-7 h-7 border-2 border-border duration-150 ease-in-out
              transition hover:rounded-3xl bg-block hover:border-border-hover
              hover:bg-bg-tab-hover rounded-md px-2 py-1 inline-flex
              items-center justify-center active:bg-tab-active font-semibold`
        }
        id={tabId.toString()}
        onClick={() => {
          setCurrentId(tabId);
        }}
        onPointerOver={showMain}
        onPointerOut={hideMain}
      >
        <span className={hidden ? "opacity-40 line-through" : ""}>
          {positionIdx + 1}
        </span>
      </button>
      {/* NOTE: temporarily hide this testcase's graph on the canvas */}
      <button
        className={`transition duration-150 absolute border-2 text-[10px] px-0
          py-0 ease-in-out rounded-3xl bg-block border-border
          hover:border-border-hover -bottom-2 -right-2 w-4 h-4 z-10 leading-none
          inline-flex items-center justify-center ${
          hidden || isHoveredMain || isHoveredSide
              ? "visible opacity-100"
              : "hover:visible hover:opacity-100 invisible opacity-0"
          }`}
        title={
          hidden
            ? "Show this testcase on the canvas"
            : "Hide this testcase on the canvas"
        }
        onPointerOver={() => setIsHoveredSide(true)}
        onPointerOut={() => setIsHoveredSide(false)}
        onClick={() =>
          setHiddenTabs((s) => {
            const next = new Set(s);
            if (next.has(tabId)) next.delete(tabId);
            else next.add(tabId);
            return next;
          })
        }
      >
        <svg
          viewBox="0 0 24 24"
          width="10"
          height="10"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-text"
        >
          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
          <circle cx="12" cy="12" r="3" />
          {hidden ? <path d="M3 3l18 18" /> : <></>}
        </svg>
      </button>
      {/* NOTE: a copy of this testcase, with the same input and modes */}
      <button
        className={`transition duration-150 absolute border-2 text-[10px] px-0
          py-0 ease-in-out rounded-3xl bg-block border-border
          hover:border-border-hover -bottom-2 -left-2 w-4 h-4 z-10 leading-none
          inline-flex items-center justify-center ${
          isHoveredMain || isHoveredSide
              ? "visible opacity-100"
              : "hover:visible hover:opacity-100 invisible opacity-0"
          }`}
        title="Duplicate this testcase"
        aria-label="Duplicate this testcase"
        onPointerOver={() => setIsHoveredSide(true)}
        onPointerOut={() => setIsHoveredSide(false)}
        onClick={() => onDuplicate(tabId)}
      >
        <svg
          viewBox="0 0 24 24"
          width="10"
          height="10"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-text"
        >
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      </button>
      {tabs.length >= 2 ? (
        <>
          <button
            className={`transition duration-150 absolute border-2 text-[10px]
              px-0 py-0 ease-in-out rounded-3xl text-format-bad border-dotted
              bg-block hover:text-format-bad-border
              hover:border-format-bad-border hover:bg-format-bad
              border-format-bad active:text-format-bad-active
              active:border-format-bad-active -top-2 -right-2 w-4 h-4 z-10
              leading-none inline-flex items-center justify-center ${
              isHoveredMain || isHoveredSide
                  ? "visible opacity-100"
                  : "hover:visible hover:opacity-100 invisible opacity-0"
              }`}
            onPointerOver={() => setIsHoveredSide(true)}
            onPointerOut={() => setIsHoveredSide(false)}
            onClick={() => {
              setTabs((tabs) => {
                const curIdx = tabs.indexOf(tabId);
                setCurrentId(
                  curIdx === 0 ? tabs[curIdx + 1] : tabs[curIdx - 1],
                );
                return [...tabs].filter((u) => u != tabId);
              });
              setTestCases((testCases) => {
                const newTestCases = new Map(testCases);
                newTestCases.delete(tabId);
                return newTestCases;
              });
              setHiddenTabs((s) => {
                if (!s.has(tabId)) return s;
                const next = new Set(s);
                next.delete(tabId);
                return next;
              });
            }}
          >
            𝖷
          </button>
        </>
      ) : (
        <></>
      )}
    </div>
  );
}
