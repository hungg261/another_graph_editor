import { useState } from "react";
import { Settings } from "../types";
import { PERSISTED_APPEARANCE } from "./shareParts";

interface Props {
  shared: Partial<Settings>;
  // NOTE: the receiver's own values, from before the link was applied
  own: Partial<Settings>;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}

/* NOTE: <<- Summary ->>
 * A link may bring its sender's appearance. It is applied for this visit
 * only; this bar lets the receiver keep it (saved like their own settings) or
 * go back to theirs.
 */
export function SharedAppearanceBar({ shared, own, setSettings }: Props) {
  const [open, setOpen] = useState<boolean>(true);
  if (!open) return <></>;

  const keep = () => {
    for (const k of PERSISTED_APPEARANCE) {
      const v = shared[k];
      if (v === undefined) continue;
      try {
        localStorage.setItem(k, String(v));
      } catch {
        // NOTE: storage may be unavailable; it stays applied for this visit
      }
    }
    setOpen(false);
  };

  const revert = () => {
    setSettings((s) => ({ ...s, ...own }));
    setOpen(false);
  };

  const btn = `px-2 rounded-md bg-clear-normal hover:bg-clear-hover`;

  return (
    <div
      role="status"
      className="fixed top-2 left-1/2 -translate-x-1/2 z-40 flex items-center
        gap-2 px-3 py-1 text-sm border-2 border-border-hover rounded-lg
        bg-block shadow shadow-shadow font-jetbrains"
    >
      <span>Showing the sender's appearance.</span>
      <button className={btn} onClick={keep}>
        Keep
      </button>
      <button className={btn} onClick={revert}>
        Use mine
      </button>
    </div>
  );
}
