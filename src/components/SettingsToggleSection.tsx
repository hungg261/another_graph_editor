import { Settings } from "../types";
import { InfoTitle } from "./InfoTitle";
import { useToggleConflicts } from "./useToggleConflicts";

interface Props {
  title: string;
  info?: string;
  leftLabel: string;
  rightLabel: string;
  toggleId: string;
  settingsName: keyof Settings;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  directed?: boolean; // NOTE: only used to name Components / SCC in tooltips
  dimmed?: boolean;
  gap?: string; // vertical spacing between title and switch
}

export function SettingsToggleSection({
  title,
  info,
  leftLabel,
  rightLabel,
  toggleId,
  settingsName,
  settings,
  setSettings,
  directed = false,
  dimmed = false,
  gap = "space-y-3",
}: Props) {
  const { change, tooltip, highlighted, hoverProps } =
    useToggleConflicts({ settingsName, settings, setSettings, directed });

  const on = Boolean(settings[settingsName]);
  const selected = dimmed ? "text-border-active" : "text-selected";
  const idle = dimmed ? "text-border-hover" : "";

  return (
    <div
      className={`flex flex-col ${gap} rounded-md ${
        highlighted
          ? "outline-dashed outline-2 outline-offset-2 outline-format-bad-border"
          : ""
      }`}
      {...hoverProps}
    >
      <InfoTitle
        title={title}
        info={info}
        dimmed={dimmed}
        conflicts={tooltip}
      />
      <div className="flex font-light text-sm justify-between">
        <span>
          <span
            className={`p-0 hover:cursor-pointer ${on ? idle : selected}`}
            onClick={() => change(false)}
          >
            {leftLabel}
          </span>
          <span className={idle}> | </span>
          <span
            className={`p-0 hover:cursor-pointer ${on ? selected : idle}`}
            onClick={() => change(true)}
          >
            {rightLabel}
          </span>
        </span>
        <label className="relative inline w-9">
          <input
            onClick={() => change(!on)}
            type="checkbox"
            checked={on}
            id={toggleId}
            className="peer invisible"
            onChange={() => {}}
          />
          <span
            className={`absolute top-0 left-0 w-9 h-5 cursor-pointer
              rounded-full bg-toggle-uncheck border-none transition-all
              duration-75 hover:bg-toggle-hover ${
                dimmed ? "peer-checked:bg-clear-active" : "peer-checked:bg-toggle-check"
              }`}
          ></span>
          <span
            className="absolute top-0.5 left-0.5 w-4 h-4 bg-toggle-circle
              rounded-full transition-all duration-75 cursor-pointer
              peer-checked:translate-x-4"
          ></span>
        </label>
      </div>
    </div>
  );
}
