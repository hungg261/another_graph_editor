interface Props {
  title: string;
  info?: string;
  dimmed?: boolean;
  conflicts?: React.ReactNode; // NOTE: which toggles this one turns off
}

// NOTE: section title with an optional (i) icon; hover or tap shows `info`
export function InfoTitle({ title, info, dimmed, conflicts }: Props) {
  // NOTE: "Name · total=23": the part after the first " · " is a value, kept
  // on one line at the right of the row instead of breaking in the middle
  const [name, ...rest] = title.split(" · ");
  const extra = rest.join(" · ");
  // NOTE: a popover that stays open after a tap is closed when the pointer
  // leaves, so it does not keep covering the toggle below
  const closeOnLeave = (e: React.MouseEvent<HTMLElement>) => {
    if (document.activeElement === e.currentTarget) e.currentTarget.blur();
  };
  return (
    <div className="relative flex items-center space-x-1.5">
      <h4
        className={
          dimmed
            ? "font-semibold text-base text-border-hover"
            : "font-semibold text-base"
        }
      >
        {dimmed ? <s>{name}</s> : name}
      </h4>
      {info ? (
        <span
          className="group shrink-0 outline-none"
          tabIndex={0}
          onMouseLeave={closeOnLeave}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
            stroke="currentColor"
            className="size-4 text-border-hover hover:text-text
              group-focus:text-text cursor-help"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
            />
          </svg>
          <div
            className="absolute left-0 right-0 top-full mt-1 z-30 invisible
              group-hover:visible group-focus:visible border-2
              border-border-hover rounded-lg bg-block px-2 py-1 text-xs
              font-normal whitespace-pre-line shadow-shadow shadow"
          >
            {info}
          </div>
        </span>
      ) : (
        <></>
      )}
      {conflicts ? (
        <span
          className="group shrink-0 outline-none"
          tabIndex={0}
          onMouseLeave={closeOnLeave}
        >
          <span
            className="text-xs leading-none border border-border-hover
              rounded px-1 text-border-hover hover:text-text
              group-focus:text-text cursor-help select-none"
          >
            ⇄
          </span>
          <div
            className="absolute left-0 right-0 top-full mt-1 z-30 invisible
              group-hover:visible group-focus:visible border-2
              border-border-hover rounded-lg bg-block px-2 py-1 text-xs
              font-normal shadow-shadow shadow"
          >
            {conflicts}
          </div>
        </span>
      ) : (
        <></>
      )}
      {extra !== "" ? (
        <span
          className={`ml-auto shrink-0 whitespace-nowrap text-[11px] tracking-tight font-light ${
            dimmed ? "text-border-hover" : ""
          }`}
        >
          {extra}
        </span>
      ) : (
        <></>
      )}
    </div>
  );
}
