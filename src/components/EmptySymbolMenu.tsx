import { useEffect, useRef, useState } from "react";
import { ModalPortal } from "./ModalPortal";
import {
  DEFAULT_EMPTY,
  EmptySymbols,
  isValidSymbol,
  setEmptySymbols,
  useEmptySymbols,
} from "./emptySymbols";

/* NOTE: <<- Summary ->>
 * The "∅" chip of the input box: a small popover to change the empty symbol
 * of the matrix, the node weights and the node labels. A symbol is only saved
 * once it is valid (1..8 characters, no spaces); until then the box is red.
 */

const FIELDS: [keyof EmptySymbols, string, string][] = [
  [
    "matrix",
    "Matrix",
    "A matrix cell with this symbol is no edge. Any integer, 0 included, is an edge of that weight.",
  ],
  [
    "weight",
    "Node weights",
    "A node weight with this symbol means the node has no weight.",
  ],
  [
    "label",
    "Node labels",
    "A node label with this symbol means the node has no label.",
  ],
];

function SymbolField({
  field,
  label,
  info,
}: {
  field: keyof EmptySymbols;
  label: string;
  info: string;
}) {
  const stored = useEmptySymbols()[field];
  const [draft, setDraft] = useState<string>(stored);

  // NOTE: follows Reset and links
  useEffect(() => setDraft(stored), [stored]);

  const ok = isValidSymbol(draft);

  return (
    <label className="flex items-center justify-between gap-3" title={info}>
      <span>{label}</span>
      <input
        value={draft}
        maxLength={8}
        spellCheck={false}
        onChange={(e) => {
          setDraft(e.target.value);
          if (isValidSymbol(e.target.value)) {
            setEmptySymbols({ [field]: e.target.value });
          }
        }}
        onBlur={() => setDraft(stored)}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        className={`bg-ovr font-semibold font-jetbrains border-2 rounded-md px-2
          w-20 text-center focus:outline-none ${
          ok
              ? "border-border focus:border-border-active"
              : "border-format-bad-border"
          }`}
      />
    </label>
  );
}

const PANEL_WIDTH = 240;

export function EmptySymbolMenu() {
  const empty = useEmptySymbols();
  const [pos, setPos] = useState<{ left: number; top: number } | undefined>();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const open = pos !== undefined;
  const changed =
    empty.matrix !== DEFAULT_EMPTY.matrix ||
    empty.weight !== DEFAULT_EMPTY.weight ||
    empty.label !== DEFAULT_EMPTY.label;

  // NOTE: `fixed` and portaled, so neither the clipping nor the scrollbar of
  // the narrow input column can touch the panel; it is kept inside the window and closes on scroll / resize
  const toggle = () => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (open || r === undefined) return setPos(undefined);
    const left = Math.max(
      8,
      Math.min(r.left, window.innerWidth - PANEL_WIDTH - 8),
    );
    setPos({ left, top: r.bottom + 6 });
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(undefined);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) {
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        title="Empty symbols: what means 'nothing here' in the matrix, node weights and node labels"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={toggle}
        className={`px-2 rounded-md hover:bg-clear-hover hover:bg-opacity-50 ${
          open ? "bg-clear-hover" : "bg-ovr-darkened bg-opacity-50" }
          ${changed ? "text-format-bad-border" : ""}`}
      >
        ∅ {empty.matrix}
      </button>
      {open && (
        <ModalPortal>
          <div
            ref={panelRef}
            style={{ left: pos.left, top: pos.top, width: PANEL_WIDTH }}
            className="fixed z-50 flex flex-col gap-2 text-sm border-2
              border-border-hover rounded-lg bg-block shadow shadow-shadow p-2"
          >
            <div className="font-semibold">Empty symbols</div>
            <div className="text-xs font-light">
              The token that means "nothing here". Shared by every tab.
            </div>
            {FIELDS.map(([field, label, info]) => (
              <SymbolField
                key={field}
                field={field}
                label={label}
                info={info}
              />
            ))}
            <div className="text-xs font-light">
              Use 0 for a classic 0/1 matrix, or -1 / INF for problems that mark
              a missing edge that way.
            </div>
            <button
              className="self-start px-2 rounded-md bg-clear-normal
                hover:bg-clear-hover"
              onClick={() => setEmptySymbols(DEFAULT_EMPTY)}
            >
              Reset
            </button>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
