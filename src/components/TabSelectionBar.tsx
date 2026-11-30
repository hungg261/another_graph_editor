import { useEffect, useState } from "react";

interface Props {
  count: number; // selected tabs
  total: number; // all tabs
  allHidden: boolean; // every selected tab is hidden on the canvas
  onAll: () => void;
  onInvert: () => void;
  onToggleHidden: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDone: () => void;
}

const icon = "inline-flex items-center justify-center w-6 h-6 border-2 rounded-md";
const quiet = "font-light underline-offset-2 hover:underline hover:text-border-hover";

// NOTE: shown under the tab row while several testcases are being selected;
// two short lines. Delete asks again in place, since a deleted tab is gone.
export function TabSelectionBar({
  count,
  total,
  allHidden,
  onAll,
  onInvert,
  onToggleHidden,
  onDuplicate,
  onDelete,
  onDone,
}: Props) {
  const [confirming, setConfirming] = useState<boolean>(false);

  // NOTE: a question about 3 tabs must not stay open for 4
  useEffect(() => setConfirming(false), [count]);

  // NOTE: a testcase always stays
  const canDelete = count > 0 && count < total;
  const none = count === 0;

  const svg = (children: React.ReactNode) => (
    <svg
      viewBox="0 0 24 24"
      width="12"
      height="12"
      fill="none"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-text"
    >
      {children}
    </svg>
  );

  const iconButton = (
    label: string,
    onClick: () => void,
    children: React.ReactNode,
  ) => (
    <button
      title={label}
      aria-label={label}
      disabled={none}
      className={`${icon} border-border bg-block ${
        none
          ? "opacity-50 cursor-not-allowed"
          : "hover:border-border-hover hover:bg-bg-tab-hover"
      }`}
      onClick={onClick}
    >
      {svg(children)}
    </button>
  );

  return (
    <div
      role="toolbar"
      aria-label="Selected testcases"
      className="flex flex-col gap-1.5 border-2 border-border rounded-lg
        bg-block px-2 py-1.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <span aria-live="polite">{count} selected</span>
          <span aria-hidden className="text-border-hover">
            ·
          </span>
          <button className={quiet} onClick={onAll}>
            All
          </button>
          <span aria-hidden className="text-border-hover">
            ·
          </span>
          <button className={quiet} onClick={onInvert}>
            Invert
          </button>
        </span>
        <button className={quiet} onClick={onDone}>
          Done
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          {iconButton(
            allHidden ? "Show the selected testcases" : "Hide the selected testcases",
            onToggleHidden,
            <>
              <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
              <circle cx="12" cy="12" r="3" />
              {allHidden ? <path d="M3 3l18 18" /> : <></>}
            </>,
          )}
          {iconButton(
            "Duplicate the selected testcases",
            onDuplicate,
            <>
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </>,
          )}
        </span>

        {confirming ? (
          <span className="flex items-center gap-1.5">
            <span>Delete {count}?</span>
            <button
              className="border-2 rounded-md px-2 border-format-bad-border
                text-format-bad-border bg-format-bad"
              onClick={() => {
                setConfirming(false);
                onDelete();
              }}
            >
              Yes
            </button>
            <button
              className="border-2 rounded-md px-2 border-border
                hover:border-border-hover"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </span>
        ) : (
          <button
            disabled={!canDelete}
            title={
              count >= total && count > 0
                ? "Keep at least one testcase"
                : "Delete the selected testcases"
            }
            className={`border-2 rounded-md px-2 border-dotted border-format-bad
              text-format-bad ${
                canDelete
                  ? `hover:border-format-bad-border hover:bg-format-bad
                    hover:text-format-bad-border`
                  : "opacity-50 cursor-not-allowed"
              }`}
            onClick={() => setConfirming(true)}
          >
            Delete {count}
          </button>
        )}
      </div>
    </div>
  );
}
