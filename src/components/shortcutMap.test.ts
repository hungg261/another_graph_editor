import { describe, expect, it } from "vitest";
import { KeyInfo, resolveShortcut } from "./shortcutMap";

const k = (over: Partial<KeyInfo>): KeyInfo => ({
  key: "",
  code: "",
  ctrl: false,
  meta: false,
  alt: false,
  shift: false,
  typing: false,
  ...over,
});

const tool = (t: string) => ({ type: "tool", tool: t });

describe("resolveShortcut: tools", () => {
  it("maps Alt+1..5", () => {
    const tools = ["move", "node", "pen", "erase", "text"];
    tools.forEach((t, i) => {
      expect(
        resolveShortcut(k({ alt: true, key: "¡", code: `Digit${i + 1}` })),
      ).toEqual(tool(t));
    });
  });

  it("works with Alt+digit while typing", () => {
    expect(
      resolveShortcut(k({ alt: true, code: "Digit5", typing: true })),
    ).toEqual(tool("text"));
  });

  it("ignores Alt+6", () => {
    expect(resolveShortcut(k({ alt: true, code: "Digit6" }))).toBeNull();
  });

  it("maps V / B / P / E / T", () => {
    const map = { v: "move", b: "node", p: "pen", e: "erase", t: "text" };
    for (const [key, t] of Object.entries(map)) {
      expect(resolveShortcut(k({ key }))).toEqual(tool(t));
      expect(resolveShortcut(k({ key: key.toUpperCase() }))).toEqual(tool(t));
    }
  });

  it("ignores letters while typing or while a dialog is open", () => {
    expect(resolveShortcut(k({ key: "t", typing: true }))).toBeNull();
    expect(resolveShortcut(k({ key: "t", modalOpen: true }))).toBeNull();
  });

  it("ignores letters with Ctrl, Meta, Alt or Shift held", () => {
    expect(resolveShortcut(k({ key: "p", ctrl: true }))).toBeNull();
    expect(resolveShortcut(k({ key: "p", meta: true }))).toBeNull();
    expect(resolveShortcut(k({ key: "p", shift: true }))).toBeNull();
    expect(resolveShortcut(k({ key: "p", alt: true }))).toBeNull();
  });

  it("falls back to the physical key when the layout gives no Latin letter", () => {
    expect(resolveShortcut(k({ key: "ㅔ", code: "KeyP" }))).toEqual(tool("pen"));
  });

  it("ignores unrelated keys", () => {
    expect(resolveShortcut(k({ key: "x" }))).toBeNull();
    expect(resolveShortcut(k({ key: "Escape" }))).toBeNull();
  });
});

describe("resolveShortcut: ctrl shortcuts", () => {
  it("undo and redo", () => {
    expect(resolveShortcut(k({ ctrl: true, key: "z" }))).toEqual({ type: "undo" });
    expect(resolveShortcut(k({ meta: true, key: "z" }))).toEqual({ type: "undo" });
    expect(resolveShortcut(k({ ctrl: true, shift: true, key: "Z" }))).toEqual({
      type: "redo",
    });
    expect(resolveShortcut(k({ ctrl: true, key: "y" }))).toEqual({ type: "redo" });
  });

  it("leaves undo and redo to the browser while typing", () => {
    expect(resolveShortcut(k({ ctrl: true, key: "z", typing: true }))).toBeNull();
    expect(resolveShortcut(k({ ctrl: true, key: "y", typing: true }))).toBeNull();
  });

  it("shortcuts list and search work while typing", () => {
    expect(resolveShortcut(k({ ctrl: true, key: "/", typing: true }))).toEqual({
      type: "shortcuts",
    });
    expect(resolveShortcut(k({ ctrl: true, key: "k", typing: true }))).toEqual({
      type: "search",
    });
  });

  it("ignores other Ctrl combos", () => {
    expect(resolveShortcut(k({ ctrl: true, key: "b" }))).toBeNull();
    expect(resolveShortcut(k({ ctrl: true, key: "i" }))).toBeNull();
  });
});
