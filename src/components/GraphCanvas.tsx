import { TestCases } from "../types";
import { Settings } from "../types";
import { useRef, useState } from "react";
import { useEffect } from "react";

import { ModalPortal } from "./ModalPortal";
import { TextLayer } from "./TextLayer";
import { ToolOptions, Toolbar } from "./Toolbar";
import { drawAllTexts } from "./textRender";
import { getTexts } from "./textStore";

import { updateDirected } from "./animateGraph";
import { updateSettings } from "./animateGraph";
import { animateGraph } from "./animateGraph";

import { resizeGraph } from "./animateGraph";
import { updateGraph } from "./animateGraph";
import { updateHidden } from "./animateGraph";
import { renderGraphToRenderer } from "./animateGraph";

import { SVGRenderer } from "./drawingTools";
import { CanvasRenderer } from "./drawingTools";

import { registerAnnotationIO } from "./shareState";
import {
  ImageExportScreen,
  ImageFormat,
  ImageOptions,
} from "./ImageExportScreen";

interface Props {
  testCases: TestCases;
  directed: boolean;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  setExport: React.Dispatch<React.SetStateAction<boolean>>;
  setImport: React.Dispatch<React.SetStateAction<boolean>>;
  hiddenTabs: Set<number>;
}

function oversampleCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  factor: number,
) {
  const width = canvas.width;
  const height = canvas.height;
  canvas.width = width * factor;
  canvas.height = height * factor;
  ctx.scale(factor, factor);
}

const OVERSAMPLE_FACTOR = 2.0;

export async function loadFontAsBase64(fontPath: string): Promise<string> {
  try {
    const response = await fetch(fontPath);
    const blob = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const base64String = reader.result.split(",")[1];
          resolve(base64String);
        } else {
          reject(new Error("Not a String"));
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Failed to load font:", error);
    return "";
  }
}

export function GraphCanvas({
  testCases,
  directed,
  settings,
  setSettings,
  setExport,
  setImport,
  hiddenTabs,
}: Props) {
  let refMain = useRef<HTMLCanvasElement>(null);
  let refAnnotation = useRef<HTMLCanvasElement>(null);
  let refText = useRef<HTMLCanvasElement>(null);
  let refIndicator = useRef<HTMLCanvasElement>(null);

  const [imageExport, setImageExport] = useState<ImageFormat | undefined>(
    undefined,
  );

  // NOTE: true when the pen layer has at least one visible pixel
  const hasAnnotation = (): boolean => {
    const canvas = refAnnotation.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !canvas.width || !canvas.height) return false;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) return true;
    return false;
  };

  const renderPng = (opt: ImageOptions): Promise<Blob | null> => {
    const canvasMain = refMain.current;
    const canvasAnnotation = refAnnotation.current;
    if (canvasMain === null || canvasAnnotation === null) {
      return Promise.resolve(null);
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx === null) return Promise.resolve(null);

    canvas.width = canvasMain.width;
    canvas.height = canvasMain.height;

    if (opt.background !== undefined) {
      ctx.fillStyle = opt.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(canvasMain, 0, 0);
    if (opt.pen) {
      ctx.drawImage(canvasAnnotation, 0, 0, canvas.width, canvas.height);
      if (refText.current !== null && getTexts().length > 0) {
        ctx.drawImage(refText.current, 0, 0, canvas.width, canvas.height);
      }
    }

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  };

  const renderSvg = async (opt: ImageOptions): Promise<Blob | null> => {
    const canvasMain = refMain.current;
    if (!canvasMain) return null;

    if (SVGRenderer.fontBase64 === "") {
      SVGRenderer.fontBase64 = await loadFontAsBase64(
        `${import.meta.env.BASE_URL}JetBrainsMono-Bold.ttf`,
      );
    }

    const pixelRatio = window.devicePixelRatio || 1;

    const svgRenderer = new SVGRenderer(
      canvasMain.width / pixelRatio,
      canvasMain.height / pixelRatio,
    );

    renderGraphToRenderer(svgRenderer);

    const overlay =
      opt.pen && hasAnnotation()
        ? refAnnotation.current!.toDataURL("image/png")
        : undefined;

    // NOTE: text stays vector text, and is drawn over the pen layer like on screen
    let top: string | undefined = undefined;
    if (opt.pen && getTexts().length > 0) {
      const textRenderer = new SVGRenderer(
        canvasMain.width / pixelRatio,
        canvasMain.height / pixelRatio,
      );
      drawAllTexts(textRenderer, getTexts(), settings.darkMode);
      top = textRenderer.getContent();
    }

    const svgContent = svgRenderer.getImage(opt.background, overlay, top);
    return new Blob([svgContent], { type: "image/svg+xml" });
  };

  const canvasColor = (): string => {
    const canvas = refMain.current;
    return canvas === null
      ? "#ffffff"
      : getComputedStyle(canvas).backgroundColor;
  };

  const resizeCanvasMain = (): void => {
    let canvas = refMain.current;

    if (canvas === null) {
      console.log("Error: `canvas` is null!");
      return;
    }

    let ctx = canvas.getContext("2d");

    if (ctx === null) {
      console.log("Error: `ctx` is null!");
      return;
    }

    const canvasBorderX = canvas.offsetWidth - canvas.clientWidth;
    const canvasBorderY = canvas.offsetHeight - canvas.clientHeight;

    const pixelRatio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    const width = pixelRatio * rect.width;
    const height = pixelRatio * rect.height;

    canvas.width = width;
    canvas.height = height;

    ctx.scale(pixelRatio, pixelRatio);

    resizeGraph(rect.width - canvasBorderX, rect.height - canvasBorderY);
  };

  const resizeCanvasOverall = (): void => {
    let canvas = refAnnotation.current;

    if (canvas === null) {
      console.log("Error: `canvas` is null!");
      return;
    }

    let ctx = canvas.getContext("2d");

    if (ctx === null) {
      console.log("Error: `ctx` is null!");
      return;
    }

    const pixelRatio = window.devicePixelRatio || 1;

    const rect = canvas.getBoundingClientRect();

    const width = pixelRatio * rect.width;
    const height = pixelRatio * rect.height;

    const annotations = ctx.getImageData(0, 0, canvas.width, canvas.height);

    canvas.width = width;
    canvas.height = height;

    ctx.scale(pixelRatio, pixelRatio);

    ctx.putImageData(annotations, 0, 0);
  };

  const resizeCanvasIndicator = (): void => {
    let canvas = refIndicator.current;

    if (canvas === null) {
      console.log("Error: `canvas` is null!");
      return;
    }

    let ctx = canvas.getContext("2d");

    if (ctx === null) {
      console.log("Error: `ctx` is null!");
      return;
    }

    const pixelRatio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    const width = pixelRatio * rect.width;
    const height = pixelRatio * rect.height;

    canvas.width = width;
    canvas.height = height;

    ctx.scale(pixelRatio, pixelRatio);
  };

  const resizeCanvas = (): void => {
    resizeCanvasMain();
    resizeCanvasOverall();
    resizeCanvasIndicator();
  };

  useEffect(() => {
    let font = new FontFace(
      "JB",
      `url(${import.meta.env.BASE_URL}JetBrainsMono-Bold.ttf)`,
    );

    font.load();
    document.fonts.add(font);

    let canvasMain = refMain.current;
    let canvasAnnotation = refAnnotation.current;
    let canvasIndicator = refIndicator.current;

    if (
      canvasMain === null ||
      canvasAnnotation === null ||
      canvasIndicator === null
    ) {
      console.log("Error: canvas is null!");
      return;
    }

    let mainRenderer = new CanvasRenderer(canvasMain);
    let indicatorRenderer = new CanvasRenderer(canvasIndicator);

    let ctxMain = canvasMain.getContext("2d");
    let ctxAnnotation = canvasAnnotation.getContext("2d");
    let ctxIndicator = canvasIndicator.getContext("2d");

    if (
      mainRenderer === null ||
      ctxMain === null ||
      ctxAnnotation === null ||
      ctxIndicator === null
    ) {
      console.log("Error: canvas context is null!");
      return;
    }

    resizeCanvas();

    animateGraph(
      canvasMain,
      canvasAnnotation,
      mainRenderer,
      indicatorRenderer,
      ctxAnnotation,
    );

    oversampleCanvas(canvasMain, ctxMain, OVERSAMPLE_FACTOR);
    oversampleCanvas(canvasAnnotation, ctxAnnotation, OVERSAMPLE_FACTOR);
    oversampleCanvas(canvasIndicator, ctxIndicator, OVERSAMPLE_FACTOR);

    // NOTE: lets a full-session share save / restore the pen strokes
    registerAnnotationIO({
      get: () => {
        if (!hasAnnotation()) return undefined;
        const rect = canvasAnnotation.getBoundingClientRect();
        // NOTE: at most 2x the CSS size, to keep the share code small
        const k = Math.min(canvasAnnotation.width / rect.width, 2);
        const tmp = document.createElement("canvas");
        tmp.width = Math.round(rect.width * k);
        tmp.height = Math.round(rect.height * k);
        tmp
          .getContext("2d")
          ?.drawImage(canvasAnnotation, 0, 0, tmp.width, tmp.height);
        return {
          data: tmp.toDataURL("image/png"),
          w: rect.width,
          h: rect.height,
        };
      },
      restore: (a) => {
        const img = new Image();
        img.onload = () => {
          const rect = canvasAnnotation.getBoundingClientRect();
          const k = canvasAnnotation.width / rect.width;
          ctxAnnotation.save();
          ctxAnnotation.setTransform(1, 0, 0, 1, 0, 0);
          ctxAnnotation.drawImage(img, 0, 0, a.w * k, a.h * k);
          ctxAnnotation.restore();
        };
        img.src = a.data;
      },
    });

    window.addEventListener("resize", resizeCanvas);
    return () => {
      window.removeEventListener("resize", resizeCanvas);
    };
  }, []);

  useEffect(() => {
    updateHidden(hiddenTabs);
    updateGraph(testCases);
  }, [testCases, hiddenTabs]);

  useEffect(() => {
    updateDirected(directed);
  }, [directed]);

  useEffect(() => {
    updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    resizeCanvasMain();
    resizeCanvasOverall();
    resizeCanvasIndicator();
  }, [settings.expandedCanvas]);

  const loseInputFocus = () => {
    if (document.activeElement instanceof HTMLTextAreaElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div className="flex h-[88vh] min-h-[28rem] pt-3 lg:pt-0 lg:h-screen">
      <div
        className={
          settings.expandedCanvas
            ? `flex flex-col w-[95%] h-full lg:h-[calc(100vh-2rem)] lg:top-4
              xl:left-1/4 xl:w-29/40 lg:left-1/3 lg:w-5/8 m-auto lg:absolute`
            : `flex flex-col w-[95%] h-full lg:w-1/3 xl:w-1/2
              lg:h-[calc(100vh-2rem)] m-auto lg:top-4 lg:left-1/2
              lg:-translate-x-1/2 lg:absolute`
        }
      >
        <Toolbar settings={settings} setSettings={setSettings} />
        <div
          onMouseEnter={loseInputFocus}
          className="h-full w-full relative select-none"
        >
          <canvas
            ref={refMain}
            className="active:cursor-pointer border-2 border-border
              hover:border-border-hover rounded-lg bg-block shadow shadow-shadow
              touch-none top-0 bottom-0 left-0 right-0 w-full h-full absolute"
          ></canvas>
          <canvas
            ref={refAnnotation}
            className={
              settings.drawMode === "node" ||
              settings.drawMode === "move" ||
              settings.drawMode === "text"
                ? `active:cursor-pointer border-2 border-transparent
                  pointer-events-none hover:border-border-hover rounded-lg
                  shadow shadow-shadow touch-none top-0 bottom-0 left-0 right-0
                  w-full h-full absolute`
                : settings.drawMode === "pen"
                  ? `border-2 border-border hover:border-border-hover rounded-lg
                    shadow shadow-shadow touch-none top-0 bottom-0 left-0
                    right-0 w-full h-full absolute`
                  : `cursor-cell border-2 border-border
                    hover:border-border-hover rounded-lg shadow shadow-shadow
                    touch-none top-0 bottom-0 left-0 right-0 w-full h-full
                    absolute`
            }
          ></canvas>
          <TextLayer canvasRef={refText} settings={settings} />
          <ToolOptions settings={settings} setSettings={setSettings} />
          <canvas
            ref={refIndicator}
            className="border-2 border-transparent hover:border-border-hover
              rounded-lg shadow shadow-shadow touch-none top-0 bottom-0 left-0
              right-0 w-full h-full absolute pointer-events-none"
          ></canvas>
        </div>
        <div className="flex justify-end space-x-3">
          <button
            className="font-jetbrains text-sm mt-3 border-2 border-border
              rounded-lg px-2 py-1.5 hover:border-border-hover"
            title="Open a share code, link or file"
            onClick={() => setImport(true)}
          >
            Import
          </button>
          <button
            className="font-jetbrains text-sm mt-3 border-2 border-border
              rounded-lg px-2 py-1.5 hover:border-border-hover"
            title="Copy the graph as problem input (edge list, matrix, DOT…)"
            onClick={() => setExport(true)}
          >
            Export
          </button>
          <div
            className="font-jetbrains text-sm mt-3 text-center border-2
              border-border rounded-lg px-2 py-1.5 justify-between items-center
              hover:border-border-hover"
          >
            <div className="inline">
              Download
            </div>
            <a
              onClick={() => setImageExport("png")}
              className="text-center inline justify-between items-center ml-2
                bg-clear-normal px-1 py-0.5 rounded-md hover:bg-clear-hover
                hover:cursor-pointer active:bg-clear-active"
            >
              PNG
            </a>
            <a
              onClick={() => setImageExport("svg")}
              className="text-center inline justify-between items-center ml-2
                bg-randomize px-1 py-0.5 rounded-md hover:bg-randomize-hover
                hover:cursor-pointer active:bg-randomize-active"
            >
              SVG
            </a>
          </div>
        </div>
      </div>
      {imageExport !== undefined ? (
        <ModalPortal>
          <ImageExportScreen
            initialFormat={imageExport}
            close={() => setImageExport(undefined)}
            render={(format, opt) =>
              format === "png" ? renderPng(opt) : renderSvg(opt)
            }
            canvasColor={canvasColor()}
          />
        </ModalPortal>
      ) : (
        <></>
      )}
    </div>
  );
}
