import { useEffect, useState } from "react";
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
  ["matrix", "Matrix", "A matrix cell with this symbol is no edge. Any integer, 0 included, is an edge of that weight."],
  ["weight", "Node weights", "A node weight with this symbol means the node has no weight."],
  ["label", "Node labels", "A node label with this symbol means the node has no label."],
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
        className={`bg-ovr font-semibold font-jetbrains border-2 rounded-md
          px-2 w-20 text-center focus:outline-none ${
            ok
              ? "border-border focus:border-border-active"
              : "border-format-bad-border"
          }`}
      />
    </label>
  );
}

export function EmptySymbolMenu() {
  const empty = useEmptySymbols();
  const [open, setOpen] = useState<boolean>(false);
  const changed =
    empty.matrix !== DEFAULT_EMPTY.matrix ||
    empty.weight !== DEFAULT_EMPTY.weight ||
    empty.label !== DEFAULT_EMPTY.label;

  // NOTE: opens in the flow of the row (basis-full) instead of floating, so
  // the narrow input column never clips it
  return (
    <>
      <button
        title="Empty symbols: what means 'nothing here' in the matrix, node weights and node labels"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`px-2 rounded-md hover:bg-clear-hover hover:bg-opacity-50 ${
          open ? "bg-clear-hover" : "bg-ovr-darkened bg-opacity-50"
        } ${changed ? "text-format-bad-border" : ""}`}
      >
        ∅ {empty.matrix} {open ? "▴" : "▾"}
      </button>
      {open && (
        <div className="basis-full flex flex-col gap-2 text-sm">
          <div className="text-xs font-light">
            The token that means "nothing here". Shared by every tab.
          </div>
          {FIELDS.map(([field, label, info]) => (
            <SymbolField key={field} field={field} label={label} info={info} />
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
      )}
    </>
  );
}
