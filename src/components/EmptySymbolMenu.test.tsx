// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EmptySymbolMenu } from "./EmptySymbolMenu";
import { DEFAULT_EMPTY, getEmptySymbols, setEmptySymbols } from "./emptySymbols";

beforeEach(() => {
  localStorage.clear();
  act(() => setEmptySymbols(DEFAULT_EMPTY, false));
});
afterEach(cleanup);

const chip = () => screen.getByRole("button", { name: /∅/ });
const field = (label: string) =>
  screen.getByText(label).parentElement!.querySelector("input")!;

describe("EmptySymbolMenu", () => {
  it("shows the current matrix symbol on the chip, closed by default", () => {
    render(<EmptySymbolMenu />);
    expect(chip().textContent).toBe("∅ _");
    expect(chip().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Empty symbols")).toBeNull();
  });

  it("opens the panel with the three fields", () => {
    render(<EmptySymbolMenu />);
    fireEvent.click(chip());
    expect(chip().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Empty symbols")).toBeTruthy();
    expect(field("Matrix").value).toBe("_");
    expect(field("Node weights").value).toBe("_");
    expect(field("Node labels").value).toBe("_");
  });

  it("saves a valid symbol immediately and updates the chip", () => {
    render(<EmptySymbolMenu />);
    fireEvent.click(chip());
    fireEvent.change(field("Matrix"), { target: { value: "0" } });
    expect(getEmptySymbols().matrix).toBe("0");
    expect(chip().textContent).toBe("∅ 0");
    expect(JSON.parse(localStorage.getItem("emptySymbols")!).matrix).toBe("0");
  });

  it("keeps the stored symbol while the draft is invalid", () => {
    render(<EmptySymbolMenu />);
    fireEvent.click(chip());
    fireEvent.change(field("Node labels"), { target: { value: "a b" } });
    expect(getEmptySymbols().label).toBe("_");
    expect(field("Node labels").value).toBe("a b"); // draft stays visible
    fireEvent.blur(field("Node labels"));
    expect(field("Node labels").value).toBe("_"); // reverts on blur
  });

  it("Reset restores the defaults in the fields", () => {
    render(<EmptySymbolMenu />);
    fireEvent.click(chip());
    fireEvent.change(field("Matrix"), { target: { value: "-1" } });
    fireEvent.change(field("Node weights"), { target: { value: "x" } });
    fireEvent.click(screen.getByText("Reset"));
    expect(getEmptySymbols()).toEqual(DEFAULT_EMPTY);
    expect(field("Matrix").value).toBe("_");
    expect(field("Node weights").value).toBe("_");
  });

  it("closes with Escape and when clicking outside", () => {
    render(<EmptySymbolMenu />);
    fireEvent.click(chip());
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Empty symbols")).toBeNull();

    fireEvent.click(chip());
    expect(screen.getByText("Empty symbols")).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText("Empty symbols")).toBeNull();
  });

  it("stays open when clicking inside the panel", () => {
    render(<EmptySymbolMenu />);
    fireEvent.click(chip());
    fireEvent.mouseDown(screen.getByText("Empty symbols"));
    expect(screen.getByText("Empty symbols")).toBeTruthy();
  });

  it("follows changes made elsewhere (e.g. a share link)", () => {
    render(<EmptySymbolMenu />);
    fireEvent.click(chip());
    act(() => setEmptySymbols({ weight: "?" }, false));
    expect(field("Node weights").value).toBe("?");
  });
});
