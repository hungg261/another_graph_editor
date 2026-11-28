import { useEffect, useState } from "react";
import { Settings } from "../types";

export type ImageFormat = "png" | "svg";

export interface ImageOptions {
  background: string | undefined; // undefined = transparent
  pen: boolean; // include the pen layer
}

type BgKind = "canvas" | "transparent" | "custom";

interface Props {
  settings: Settings;
  initialFormat: ImageFormat;
  close: () => void;
  render: (format: ImageFormat, opt: ImageOptions) => Promise<Blob | null>;
  canvasColor: string; // current canvas background (follows the theme)
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, v: string): void {
  try {
    localStorage.setItem(key, v);
  } catch {
    // NOTE: storage may be unavailable
  }
}

// NOTE: shows what will be downloaded; a checkerboard makes transparency visible
const CHECKER = `repeating-conic-gradient(#8884 0% 25%, transparent 0% 50%) 50% / 16px 16px`;

export function ImageExportScreen({
  settings,
  initialFormat,
  close,
  render,
  canvasColor,
}: Props) {
  const en = settings.language === "en";

  const [format, setFormat] = useState<ImageFormat>(initialFormat);
  const [bgKind, setBgKind] = useState<BgKind>(() => {
    const v = load("imageBgKind");
    return v === "transparent" || v === "custom" ? v : "canvas";
  });
  const [custom, setCustom] = useState<string>(
    () => load("imageBgCustom") ?? "#ffffff",
  );
  const [pen, setPen] = useState<boolean>(() => load("imagePen") !== "false");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined);

  const background =
    bgKind === "transparent"
      ? undefined
      : bgKind === "custom"
        ? custom
        : canvasColor;

  useEffect(() => {
    let alive = true;
    render(format, { background, pen }).then((b) => alive && setBlob(b));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, background, pen]);

  useEffect(() => {
    if (blob === null) {
      setPreviewUrl(undefined);
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  const pill = (active: boolean) =>
    `px-2 rounded-md text-sm ${
      active
        ? "bg-clear-hover"
        : "bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover hover:bg-opacity-50"
    }`;

  const download = () => {
    if (blob === null) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "graph" + Date.now() + "." + format;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 bg-ovr-darkened bg-opacity-80 z-[100] flex
        font-jetbrains overflow-auto p-2"
      onClick={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div
        className="flex flex-col border-2 rounded-lg bg-block shadow-shadow
          shadow border-border hover:border-border-hover p-3 space-y-3 w-150
          max-w-[95vw] m-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <h4 className="text-base font-semibold">
            {en ? "Download image" : "下载图片"}
          </h4>
          <button
            className="text-border-hover hover:text-text"
            onClick={close}
          >
            ✕
          </button>
        </div>

        <hr className="border-dashed border-border" />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <div className="flex gap-1">
            {(["png", "svg"] as ImageFormat[]).map((f) => (
              <button
                key={f}
                className={pill(format === f)}
                onClick={() => setFormat(f)}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className="opacity-70">{en ? "Background" : "背景"}</span>
            {(
              [
                ["canvas", en ? "canvas" : "画布色"],
                ["transparent", en ? "none" : "透明"],
                ["custom", en ? "custom" : "自定义"],
              ] as [BgKind, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                className={pill(bgKind === k)}
                onClick={() => {
                  setBgKind(k);
                  save("imageBgKind", k);
                }}
              >
                {label}
              </button>
            ))}
            {bgKind === "custom" ? (
              <input
                type="color"
                value={custom}
                className="w-7 h-6 bg-transparent cursor-pointer"
                onChange={(e) => {
                  setCustom(e.target.value);
                  save("imageBgCustom", e.target.value);
                }}
              />
            ) : (
              <></>
            )}
          </div>

          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pen}
              onChange={(e) => {
                setPen(e.target.checked);
                save("imagePen", String(e.target.checked));
              }}
            />
            <span>{en ? "pen drawings" : "笔迹"}</span>
          </label>
        </div>

        <div
          className="border-2 border-border rounded-md flex items-center
            justify-center overflow-auto max-h-[60vh] p-2"
          style={{ background: CHECKER }}
        >
          {previewUrl !== undefined ? (
            <img
              src={previewUrl}
              alt="preview"
              className="max-w-full max-h-[56vh] object-contain"
            />
          ) : (
            <span className="text-sm opacity-70 py-8">…</span>
          )}
        </div>

        <div className="flex justify-end">
          <button
            className="bg-clear-normal hover:bg-clear-hover active:bg-clear-active
              rounded-md px-2 py-1 text-sm disabled:opacity-50"
            disabled={blob === null}
            onClick={download}
          >
            {en ? "Download" : "下载"} {format.toUpperCase()}
          </button>
        </div>
      </div>
    </div>
  );
}
