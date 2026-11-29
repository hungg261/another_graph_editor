import { ReactNode, useEffect, useRef, useState } from "react";

/* NOTE: <<- Summary ->>
 * A small button + floating panel. Closes on Esc and on a press outside, like
 * the menus in ShareButtons and CornerBar. `trigger` gets the open state so
 * it can look pressed. `keepFocus` stops the button from taking focus, so a
 * text box being edited does not lose it.
 */

interface Props {
  trigger: (open: boolean) => ReactNode;
  title: string;
  children: ReactNode | ((close: () => void) => ReactNode);
  keepFocus?: boolean;
  align?: "left" | "right";
  buttonClass?: string;
}

export function Popover({
  trigger,
  title,
  children,
  keepFocus,
  align = "left",
  buttonClass = "",
}: Props) {
  const [open, setOpen] = useState<boolean>(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        className={buttonClass}
        title={title}
        aria-haspopup="true"
        aria-expanded={open}
        onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
        onClick={() => setOpen(!open)}
      >
        {trigger(open)}
      </button>
      {open && (
        <div
          className={`absolute top-full mt-1.5 z-30 border-2 border-border-hover
            rounded-lg bg-block shadow shadow-shadow p-2 ${
              align === "right" ? "right-0" : "left-0"
            }`}
          onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
        >
          {typeof children === "function"
            ? children(() => setOpen(false))
            : children}
        </div>
      )}
    </div>
  );
}
