import { Settings } from "../types";
import { AlgorithmSettings } from "./AlgorithmSettings";
import { AppearanceSettings } from "./AppearanceSettings";
import { ModeSettings } from "./ModeSettings";

interface Props {
  hasPlacement?: boolean; // a built structure is on the canvas
  tabs?: number[]; // the testcase tabs, in order (the Checker picks two)
  directed: boolean;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}

export function GraphSettings({
  hasPlacement,
  tabs,
  directed,
  settings,
  setSettings,
}: Props) {
  return (
    <div
      className="font-jetbrains flex flex-col hover:border-border-hover
        xl:right-5/200 space-y-3 z-10 lg:absolute lg:right-1/24 xl:w-1/5
        lg:top-4 lg:bottom-4 lg:w-1/4 w-[95%] mx-auto mb-4 lg:m-0
        lg:overflow-y-auto lg:overflow-x-hidden lg:pb-2 lg:pr-1 thin-scrollbar
        [&>*]:shrink-0"
    >
      <div className="no-scrollbar overflow-scroll">
        <div className="flex space-x-3">
          <button
            className={
              settings.settingsFormat === "modes"
                ? `h-7 border-2 border-clear-normal bg-clear-hover
                  hover:bg-clear-active rounded-md px-2 py-1 inline-flex
                  items-center justify-center active:bg-tab-active
                  font-semibold`
                : `h-7 border-2 border-border bg-block hover:border-border-hover
                  hover:bg-bg-tab-hover rounded-md px-2 py-1 inline-flex
                  items-center justify-center active:bg-tab-active
                  font-semibold`
            }
            onClick={() => {
              setSettings({ ...settings, settingsFormat: "modes" });
              localStorage.setItem("settingsFormat", "modes");
            }}
          >
            Modes
          </button>
          <button
            className={
              settings.settingsFormat === "algos"
                ? `h-7 border-2 border-clear-normal bg-clear-hover
                  hover:bg-clear-active rounded-md px-2 py-1 inline-flex
                  items-center justify-center active:bg-tab-active
                  font-semibold`
                : `h-7 border-2 border-border bg-block hover:border-border-hover
                  hover:bg-bg-tab-hover rounded-md px-2 py-1 inline-flex
                  items-center justify-center active:bg-tab-active
                  font-semibold`
            }
            onClick={() => {
              setSettings({ ...settings, settingsFormat: "algos" });
              localStorage.setItem("settingsFormat", "algos");
            }}
          >
            Algos
          </button>
          <button
            className={
              settings.settingsFormat === "appearance"
                ? `h-7 border-2 border-clear-normal bg-clear-hover
                  hover:bg-clear-active rounded-md px-2 py-1 inline-flex
                  items-center justify-center active:bg-tab-active
                  font-semibold`
                : `h-7 border-2 border-border bg-block hover:border-border-hover
                  hover:bg-bg-tab-hover rounded-md px-2 py-1 inline-flex
                  items-center justify-center active:bg-tab-active
                  font-semibold`
            }
            onClick={() => {
              setSettings({ ...settings, settingsFormat: "appearance" });
              localStorage.setItem("settingsFormat", "appearance");
            }}
          >
            Appearance
          </button>
        </div>
      </div>
      <ModeSettings
        hasPlacement={hasPlacement}
        directed={directed}
        settings={settings}
        setSettings={setSettings}
      />
      <AlgorithmSettings
        tabs={tabs}
        directed={directed}
        settings={settings}
        setSettings={setSettings}
      />
      <AppearanceSettings
        directed={directed}
        settings={settings}
        setSettings={setSettings}
      />
    </div>
  );
}
