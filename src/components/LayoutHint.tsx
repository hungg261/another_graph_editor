import { useEffect, useState } from "react";
import { Settings } from "../types";

interface Props {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}

const SEEN_KEY = "relaxedHintSeen";

function seen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "true";
  } catch {
    return false;
  }
}

// NOTE: shown once, after the user dragged nodes that were pulled back
// (animateGraph sends "layouthint"); one click turns Relaxed Layout on
export function LayoutHint({ settings, setSettings }: Props) {
  const [open, setOpen] = useState<boolean>(false);

  useEffect(() => {
    const show = () => {
      if (!seen()) setOpen(true);
    };
    window.addEventListener("layouthint", show);
    return () => window.removeEventListener("layouthint", show);
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(SEEN_KEY, "true");
    } catch {
      // NOTE: storage may be unavailable; the hint then shows again later
    }
    setOpen(false);
  };

  if (!open || settings.relaxedMode) return <></>;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] font-jetbrains
        flex items-center gap-3 border-2 rounded-lg bg-block shadow-shadow
        shadow border-border px-3 py-2 text-sm max-w-[95%]"
    >
      <span>Nodes keep snapping back into place?</span>
      <button
        className="bg-randomize hover:bg-randomize-hover rounded-md px-2 py-0.5
          whitespace-nowrap"
        onClick={() => {
          setSettings((s) => ({ ...s, relaxedMode: true }));
          dismiss();
        }}
      >
        Turn on Relaxed Layout
      </button>
      <button
        className="bg-clear-normal hover:bg-clear-hover rounded-md px-2 py-0.5"
        aria-label="Dismiss"
        onClick={dismiss}
      >
        ✕
      </button>
    </div>
  );
}
