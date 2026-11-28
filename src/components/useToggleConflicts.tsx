import { useEffect, useState } from "react";
import { Settings } from "../types";
import { applyToggle, conflictsOf, settingName } from "./settingsConflicts";

type Key = keyof Settings;

interface Args {
  settingsName: Key;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  directed: boolean;
}

function emitHover(key: Key | null) {
  window.dispatchEvent(new CustomEvent<Key | null>("conflicthover", { detail: key }));
}

/* NOTE: <<- Summary ->>
 * Shared by both toggle components. Returns
 * - `change(value)`: sets the toggle and turns off whatever conflicts with it
 * - `tooltip`: explanation for the conflict icon (undefined if no conflicts)
 * - `highlighted`: another (off) toggle is hovered and turning it on would
 *   turn this (on) toggle off
 * - `hoverProps`: mouse handlers that broadcast the hover to the other toggles
 */
export function useToggleConflicts({
  settingsName,
  settings,
  setSettings,
  directed,
}: Args) {
  const lang = settings.language;
  const en = lang === "en";
  const [hoverKey, setHoverKey] = useState<Key | null>(null);

  useEffect(() => {
    const onHover = (e: Event) =>
      setHoverKey((e as CustomEvent<Key | null>).detail);
    window.addEventListener("conflicthover", onHover);
    return () => window.removeEventListener("conflicthover", onHover);
  }, []);

  const conflicts = conflictsOf(settingsName);
  const isOn = Boolean(settings[settingsName]);

  const highlighted =
    hoverKey !== null &&
    hoverKey !== settingsName &&
    isOn &&
    conflictsOf(hoverKey).includes(settingsName);

  const tooltip =
    conflicts.length === 0 ? undefined : (
      <>
        <div>{en ? "Turning this on turns off:" : "开启后会关闭："}</div>
        <ul className="list-disc list-inside">
          {conflicts.map((k) => (
            <li
              key={k}
              className={
                settings[k] ? "font-semibold text-format-bad-border" : ""
              }
            >
              {settingName(k, directed, lang)}
              {settings[k] ? (en ? " (on now)" : "（当前已开启）") : ""}
            </li>
          ))}
        </ul>
      </>
    );

  const change = (value: boolean) => {
    setSettings((s) => applyToggle(s, settingsName, value));
    emitHover(null);
  };

  const hoverProps = {
    onMouseEnter: () => {
      if (conflicts.length && !isOn) emitHover(settingsName);
    },
    onMouseLeave: () => emitHover(null),
  };

  return { change, tooltip, highlighted, hoverProps };
}
