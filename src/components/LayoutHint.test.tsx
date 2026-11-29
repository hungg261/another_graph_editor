// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Settings } from "../types";
import { LayoutHint } from "./LayoutHint";

const asSettings = (relaxedMode: boolean) => ({ relaxedMode }) as Settings;
const hint = () => act(() => void window.dispatchEvent(new Event("layouthint")));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("LayoutHint", () => {
  it("is hidden until the app reports snapped-back nodes", () => {
    render(<LayoutHint settings={asSettings(false)} setSettings={() => {}} />);
    expect(screen.queryByRole("status")).toBeNull();
    hint();
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("one click turns Relaxed Layout on and is not shown again", () => {
    const setSettings = vi.fn();
    render(<LayoutHint settings={asSettings(false)} setSettings={setSettings} />);
    hint();
    fireEvent.click(screen.getByText("Turn on Relaxed Layout"));
    const update = setSettings.mock.calls[0][0] as (s: Settings) => Settings;
    expect(update(asSettings(false)).relaxedMode).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
    hint();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("Dismiss hides it for good", () => {
    render(<LayoutHint settings={asSettings(false)} setSettings={() => {}} />);
    hint();
    fireEvent.click(screen.getByLabelText("Dismiss"));
    hint();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stays hidden when Relaxed Layout is already on", () => {
    render(<LayoutHint settings={asSettings(true)} setSettings={() => {}} />);
    hint();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
