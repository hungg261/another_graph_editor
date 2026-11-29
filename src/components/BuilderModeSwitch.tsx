export type BuilderMode = "text" | "graph";

interface Props {
  mode: BuilderMode;
  setMode: (m: BuilderMode) => void;
}

// NOTE: the two halves of the panel that Build… opens
export function BuilderModeSwitch({ mode, setMode }: Props) {
  const chip = (selected: boolean) =>
    `px-1 py-0.5 rounded-md flex-1 text-center whitespace-nowrap ${
      selected
        ? "bg-clear-hover"
        : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
          hover:bg-opacity-50`
    }`;
  return (
    <div className="flex gap-1 text-xs" role="tablist">
      {(
        [
          ["text", "From text"],
          ["graph", "From graph"],
        ] as [BuilderMode, string][]
      ).map(([m, label]) => (
        <button
          key={m}
          role="tab"
          aria-selected={mode === m}
          title={
            m === "text"
              ? "Build a trie, tree, heap… from text"
              : "Turn this tab's graph into another graph"
          }
          className={chip(mode === m)}
          onClick={() => setMode(m)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
