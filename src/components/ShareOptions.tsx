import {
  EVERYTHING,
  GRAPH_ONLY,
  SHARE_PART_INFO,
  SharePart,
  ShareParts,
  partsToList,
  saveShareParts,
} from "./shareParts";

interface Props {
  parts: ShareParts;
  onChange: (parts: ShareParts) => void;
}

/* NOTE: <<- Summary ->>
 * The checkboxes that say what a share link carries besides the graph text,
 * with two presets. Used by the Share menu and by the Share code view of the
 * export dialog; the choice is remembered.
 */
export function ShareOptions({ parts, onChange }: Props) {
  const set = (next: ShareParts) => {
    saveShareParts(next);
    onChange(next);
  };

  const preset = (p: ShareParts, label: string) => {
    const active = partsToList(p).join() === partsToList(parts).join();
    return (
      <button
        key={label}
        className={`px-2 rounded-md text-xs ${
          active
            ? "bg-clear-hover"
            : "bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover hover:bg-opacity-50"
        }`}
        onClick={() => set({ ...p })}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <span className="text-xs opacity-70">Always the graph, plus:</span>
        <span className="flex-1" />
        {preset(GRAPH_ONLY, "Graph only")}
        {preset(EVERYTHING, "Everything")}
      </div>
      {SHARE_PART_INFO.map((p) => (
        <label
          key={p.id}
          className="flex items-start gap-2 px-1 rounded-md cursor-pointer
            hover:bg-clear-hover hover:bg-opacity-50"
        >
          <input
            type="checkbox"
            className="mt-1"
            checked={parts[p.id as SharePart]}
            onChange={(e) => set({ ...parts, [p.id]: e.target.checked })}
          />
          <span className="flex flex-col">
            <span className="text-sm">{p.label}</span>
            <span className="text-xs opacity-70">{p.desc}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
