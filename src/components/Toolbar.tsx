import {
  ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Settings } from "../types";
import { GraphPalette } from "./GraphPalette";
import { Popover } from "./Popover";
import { clearAnnotations } from "./animateGraph";
import {
  canRedo,
  canUndo,
  getHistoryVersion,
  redo,
  subscribeHistory,
  undo,
} from "./history";
import { MAX_SIZE, MIN_SIZE } from "./textAnnotations";
import { annotationColor } from "./textRender";
import {
  applyStyle,
  deleteSelected,
  getTextUi,
  getTexts,
  hasTarget,
  subscribeTexts,
  targetAnnotation,
} from "./textStore";

/* NOTE: <<- Summary ->>
 * The canvas toolbar. One row: colour (a popover with the whole palette), the
 * five tools, undo / redo, and a "more" menu for Clear and Expand. Below it,
 * a thin options row that only shows for the tools that have options (Pen,
 * Eraser, Text), so the settings sit next to the canvas without taking space
 * when they are not needed.
 */

interface Props {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}

type Mode = Settings["drawMode"];

const BTN =
  "inline-flex transition duration-500 ease-in-out hover:rounded-3xl border-2 " +
  "text-center text-lg hover:border-border-hover rounded-md w-7 h-7 " +
  "items-center justify-center active:bg-tab-active disabled:opacity-40 " +
  "disabled:pointer-events-none";

const btnClass = (active: boolean) =>
  `${BTN} ${
    active
      ? "border-clear-normal bg-clear-hover hover:bg-clear-active"
      : "border-border hover:bg-bg-tab-hover"
  }`;

function ToolButton(props: {
  active?: boolean;
  title: string;
  disabled?: boolean;
  keepFocus?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      className={btnClass(props.active === true)}
      title={props.title}
      aria-label={props.title}
      aria-pressed={props.active}
      disabled={props.disabled}
      // NOTE: keeps a text box that is being edited from losing focus
      onMouseDown={props.keepFocus ? (e) => e.preventDefault() : undefined}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

const OPTIONS =
  "absolute z-30 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm font-jetbrains " +
  "rounded-lg border-2 border-border bg-block/90 px-2 py-1.5 shadow " +
  "shadow-shadow backdrop-blur-sm max-w-[calc(100%-1rem)]";

const persist = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // NOTE: storage can be blocked; the setting still works for this session
  }
};

const SLIDER =
  "range appearance-none outline-none bg-slider h-1 w-24 rounded-full " +
  "cursor-ew-resize [&::-webkit-slider-thumb]:appearance-none " +
  "[&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 " +
  "[&::-webkit-slider-thumb]:border-none " +
  "[&::-webkit-slider-thumb]:bg-slider-thumb-canvas " +
  "[&::-webkit-slider-thumb]:rounded-full " +
  "[&::-moz-range-thumb]:bg-slider-thumb-canvas [&::-moz-range-thumb]:w-4 " +
  "[&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:border-none " +
  "[&::-moz-range-thumb]:rounded-full";

function Slider(props: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span>{props.label}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        className={SLIDER}
        onChange={(e) => props.onChange(Number.parseInt(e.target.value))}
      />
    </label>
  );
}

const ICON = "stroke-text w-4/5 h-4/5";

const icons: Record<Mode, ReactNode> = {
  move: (
    <svg viewBox="0 0 24 24" fill="none" className={ICON}>
      <path
        d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  node: (
    <svg viewBox="0 0 100 100" className="fill-text w-4/5 h-4/5">
      <path d="M83.095,47.878c-0.001-0.001-0.003-0.002-0.004-0.003l-32.088-32.09l-0.001,0l0,0c-0.984-0.984-2.578-0.984-3.562,0l-5.26,5.26L30.934,9.799c-0.903-0.943-2.166-1.535-3.571-1.534c-2.743-0.001-4.966,2.231-4.964,4.986c0,1.426,0.603,2.703,1.558,3.612l11.203,11.205L7.883,55.344c0,0,0,0,0,0c-0.984,0.983-0.984,2.578,0,3.562l32.091,32.092c0.984,0.984,2.579,0.984,3.562,0l0.001-0.001L83.095,51.44C84.078,50.456,84.078,48.861,83.095,47.878z M63.391,57.106H20.233l29.003-29.004l21.579,21.58L63.391,57.106z" />
      <path d="M91.073,73.735l-5.97-10.339c-0.031-0.058-0.061-0.117-0.098-0.171L84.99,63.2l-0.004,0.002c-0.302-0.418-0.788-0.69-1.351-0.69c-0.508,0-0.952,0.231-1.256,0.588l-0.016-0.009l-0.059,0.103c-0.086,0.116-0.162,0.239-0.217,0.375l-5.835,10.105c-1.144,1.535-1.829,3.432-1.829,5.493c0,5.09,4.124,9.217,9.216,9.217c5.093,0,9.217-4.127,9.217-9.217C92.856,77.133,92.189,75.26,91.073,73.735z" />
    </svg>
  ),
  pen: (
    <svg viewBox="0 0 24 24" fill="none" className={ICON}>
      <path
        d="M15.4998 5.49994L18.3282 8.32837M3 20.9997L3.04745 20.6675C3.21536 19.4922 3.29932 18.9045 3.49029 18.3558C3.65975 17.8689 3.89124 17.4059 4.17906 16.9783C4.50341 16.4963 4.92319 16.0765 5.76274 15.237L17.4107 3.58896C18.1918 2.80791 19.4581 2.80791 20.2392 3.58896C21.0202 4.37001 21.0202 5.63634 20.2392 6.41739L8.37744 18.2791C7.61579 19.0408 7.23497 19.4216 6.8012 19.7244C6.41618 19.9932 6.00093 20.2159 5.56398 20.3879C5.07171 20.5817 4.54375 20.6882 3.48793 20.9012L3 20.9997Z"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  erase: (
    <svg viewBox="0 0 24 24" className="fill-text w-4/5 h-4/5">
      <path d="M14 19h7v2h-9l-3.998.002-6.487-6.487a1 1 0 0 1 0-1.414L12.12 2.494a1 1 0 0 1 1.415 0l7.778 7.778a1 1 0 0 1 0 1.414L14 19zm1.657-4.485l3.535-3.536-6.364-6.364-3.535 3.536 6.364 6.364z" />
    </svg>
  ),
  text: (
    <svg viewBox="0 0 24 24" fill="none" className={ICON}>
      <path
        d="M5 6V4h14v2M12 4v16M9 20h6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

const TOOLS: { mode: Mode; title: string }[] = [
  { mode: "move", title: "Move (V or Alt+1): drag nodes, drag empty space to pan" },
  { mode: "node", title: "Paint (B or Alt+2)" },
  { mode: "pen", title: "Pen (P or Alt+3)" },
  { mode: "erase", title: "Eraser (E or Alt+4)" },
  { mode: "text", title: "Text (T or Alt+5): click to add, click text to edit, drag to move" },
];

export function Toolbar({ settings, setSettings }: Props) {
  // NOTE: re-render when the undo / redo stacks change
  useSyncExternalStore(subscribeHistory, getHistoryVersion);
  const undoable = canUndo();
  const redoable = canRedo();

  // NOTE: picking a colour while a text block is selected recolours it
  const prevColor = useRef(settings.markColor);
  useEffect(() => {
    if (
      prevColor.current !== settings.markColor &&
      settings.drawMode === "text" &&
      hasTarget()
    ) {
      applyStyle({ color: settings.markColor });
    }
    prevColor.current = settings.markColor;
  }, [settings.markColor, settings.drawMode]);

  const set = (patch: Partial<Settings>) =>
    setSettings((s) => ({ ...s, ...patch }));

  const swatch =
    settings.markColor === 2
      ? "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)"
      : annotationColor(settings.markColor, settings.darkMode);

  return (
    <div className="font-jetbrains mb-3">
      <div className="flex justify-between items-center gap-x-3">
        <Popover
          title="Colour"
          keepFocus
          buttonClass={`${BTN} border-border w-auto px-1.5 gap-1.5 text-sm`}
          trigger={(open) => (
            <>
              <span
                className="inline-block w-4 h-4 rounded-full border-2 border-text"
                style={{ background: swatch }}
              />
              <span className="text-xs">{open ? "▴" : "▾"}</span>
            </>
          )}
        >
          <div className="w-max">
            <GraphPalette settings={settings} setSettings={setSettings} />
          </div>
        </Popover>

        <div className="flex flex-wrap justify-end items-center gap-x-3 gap-y-1.5">
          <div className="flex gap-1.5 shrink-0">
            {TOOLS.map((t) => (
              <ToolButton
                key={t.mode}
                active={settings.drawMode === t.mode}
                title={t.title}
                onClick={() => set({ drawMode: t.mode })}
              >
                {icons[t.mode]}
              </ToolButton>
            ))}
          </div>
          <div className="flex gap-1.5 shrink-0">
            <ToolButton
              title="Undo (Ctrl+Z)"
              disabled={!undoable}
              onClick={undo}
            >
              <svg viewBox="0 0 24 24" fill="none" className={ICON}>
                <path
                  d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </ToolButton>
            <ToolButton
              title="Redo (Ctrl+Y)"
              disabled={!redoable}
              onClick={redo}
            >
              <svg viewBox="0 0 24 24" fill="none" className={ICON}>
                <path
                  d="m15 14 5-5-5-5M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </ToolButton>
          </div>
          <Popover
            title="More"
            align="right"
            buttonClass={btnClass(false)}
            trigger={() => <span className="leading-none pb-1">⋯</span>}
          >
            {(close) => (
              <div className="flex flex-col gap-1 text-sm whitespace-nowrap">
                <button
                  className="text-left px-2 py-1 rounded-md hover:bg-bg-tab-hover"
                  title="Remove every pen stroke and text block"
                  onClick={() => {
                    clearAnnotations();
                    close();
                  }}
                >
                  Clear ALL Annotations
                </button>
                <button
                  className="hidden lg:block text-left px-2 py-1 rounded-md hover:bg-bg-tab-hover"
                  onClick={() => {
                    set({ expandedCanvas: !settings.expandedCanvas });
                    close();
                  }}
                >
                  {settings.expandedCanvas ? "Contract Canvas" : "Expand Canvas"}
                </button>
              </div>
            )}
          </Popover>
        </div>
      </div>

    </div>
  );
}

const CORNERS = [
  "left-2 top-2",
  "right-2 top-2",
  "right-2 bottom-2",
  "left-2 bottom-2",
];

function loadCorner(): number {
  try {
    const n = Number.parseInt(localStorage.getItem("optionsCorner") ?? "0");
    return n >= 0 && n < CORNERS.length ? n : 0;
  } catch {
    return 0;
  }
}

/* NOTE: <<- Summary ->>
 * The options of the active tool (Pen, Eraser, Text). It floats over a corner
 * of the canvas, so the canvas never changes height when the tool changes,
 * and the corner button moves it away from wherever you want to draw. It is
 * rendered inside the canvas stage, next to the canvases.
 */
export function ToolOptions({ settings, setSettings }: Props) {
  useSyncExternalStore(subscribeTexts, getTexts);
  const ui = useSyncExternalStore(subscribeTexts, getTextUi);
  const [corner, setCorner] = useState<number>(loadCorner);

  const set = (patch: Partial<Settings>) =>
    setSettings((s) => ({ ...s, ...patch }));

  const target = targetAnnotation();
  const bold = target?.bold ?? settings.textBold;
  const italic = target?.italic ?? settings.textItalic;
  const strike = target?.strike ?? settings.textStrike;
  const size = target?.size ?? settings.textSize;

  const toggle = (key: "bold" | "italic" | "strike") => {
    const next = !{ bold, italic, strike }[key];
    const name = { bold: "textBold", italic: "textItalic", strike: "textStrike" }[
      key
    ] as "textBold" | "textItalic" | "textStrike";
    set({ [name]: next });
    persist(name, String(next));
    applyStyle({ [key]: next });
  };

  const changeSize = (next: number) => {
    const v = Math.min(MAX_SIZE, Math.max(MIN_SIZE, next));
    set({ textSize: v });
    persist("textSize", String(v));
    applyStyle({ size: v });
  };

  if (
    settings.drawMode !== "pen" &&
    settings.drawMode !== "erase" &&
    settings.drawMode !== "text"
  ) {
    return null;
  }

  return (
    <div className={`${OPTIONS} ${CORNERS[corner]}`}>
      <button
        className="inline-flex w-6 h-6 items-center justify-center rounded-md border-2 border-border hover:border-border-hover text-xs"
        title="Move this panel to another corner of the canvas"
        aria-label="Move this panel to another corner of the canvas"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const next = (corner + 1) % CORNERS.length;
          setCorner(next);
          persist("optionsCorner", String(next));
        }}
      >
        ⇱
      </button>
      {settings.drawMode === "pen" && (
        <div className="contents">
          <Slider
            label="Thickness"
            min={0}
            max={45}
            step={3}
            value={settings.penThickness - 1}
            onChange={(v) => {
              set({ penThickness: 1 + v });
              persist("penThickness", String(1 + v));
            }}
          />
          <Slider
            label="Transparency"
            min={0}
            max={90}
            step={6}
            value={settings.penTransparency}
            onChange={(v) => {
              set({ penTransparency: v });
              persist("penTransparency", String(v));
            }}
          />
        </div>
      )}

      {settings.drawMode === "erase" && (
        <div className="contents">
          <Slider
            label="Radius"
            min={0}
            max={90}
            step={6}
            value={settings.eraserRadius - 10}
            onChange={(v) => {
              set({ eraserRadius: 10 + v });
              persist("eraserRadius", String(10 + v));
            }}
          />
        </div>
      )}

      {settings.drawMode === "text" && (
        <div className="contents">
          <div className="flex items-center gap-1.5">
            <ToolButton
              keepFocus
              title="Smaller"
              onClick={() => changeSize(size - 2)}
            >
              −
            </ToolButton>
            <span className="w-8 text-center" title="Text size (px)">
              {size}
            </span>
            <ToolButton
              keepFocus
              title="Larger"
              onClick={() => changeSize(size + 2)}
            >
              +
            </ToolButton>
          </div>
          <div className="flex items-center gap-1.5">
            <ToolButton
              keepFocus
              active={bold}
              title="Bold (Ctrl+B)"
              onClick={() => toggle("bold")}
            >
              <b>B</b>
            </ToolButton>
            <ToolButton
              keepFocus
              active={italic}
              title="Italic (Ctrl+I)"
              onClick={() => toggle("italic")}
            >
              <i>I</i>
            </ToolButton>
            <ToolButton
              keepFocus
              active={strike}
              title="Strikethrough (Ctrl+Shift+X)"
              onClick={() => toggle("strike")}
            >
              <s>S</s>
            </ToolButton>
          </div>
          {ui.selectedId !== null && ui.draft === null && (
            <button
              className="px-2 py-0.5 border-2 border-border rounded-md hover:border-border-hover"
              title="Delete the selected text (Delete)"
              onClick={deleteSelected}
            >
              Delete
            </button>
          )}
          <span
            className="text-xs px-1.5 py-0.5 border border-border rounded cursor-help opacity-70"
            title="Basic Markdown: **bold**  *italic*  ~~strike~~  `code`  # heading  - list  1. list. No math or links."
          >
            MD
          </span>
        </div>
      )}
    </div>
  );
}
