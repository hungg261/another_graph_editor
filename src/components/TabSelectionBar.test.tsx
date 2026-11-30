// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TabSelectionBar } from "./TabSelectionBar";

afterEach(cleanup);

function setup(over: Partial<React.ComponentProps<typeof TabSelectionBar>> = {}) {
  const fns = {
    onAll: vi.fn(),
    onInvert: vi.fn(),
    onToggleHidden: vi.fn(),
    onDuplicate: vi.fn(),
    onDelete: vi.fn(),
    onDone: vi.fn(),
  };
  const props = { count: 2, total: 5, allHidden: false, ...fns, ...over };
  const view = render(<TabSelectionBar {...props} />);
  return { ...fns, ...view, props };
}

const del = (n: number) => screen.getByRole("button", { name: `Delete ${n}` });

describe("TabSelectionBar", () => {
  it("is a labelled toolbar that says how many are selected", () => {
    setup({ count: 3 });
    expect(screen.getByRole("toolbar", { name: "Selected testcases" })).toBeTruthy();
    expect(screen.getByText("3 selected")).toBeTruthy();
  });

  it("All, Invert and Done call back", () => {
    const f = setup();
    fireEvent.click(screen.getByText("All"));
    fireEvent.click(screen.getByText("Invert"));
    fireEvent.click(screen.getByText("Done"));
    expect(f.onAll).toHaveBeenCalledTimes(1);
    expect(f.onInvert).toHaveBeenCalledTimes(1);
    expect(f.onDone).toHaveBeenCalledTimes(1);
  });

  it("hides, then offers to show once every selected testcase is hidden", () => {
    const f = setup();
    fireEvent.click(screen.getByLabelText("Hide the selected testcases"));
    expect(f.onToggleHidden).toHaveBeenCalledTimes(1);
    cleanup();
    setup({ allHidden: true });
    expect(screen.getByLabelText("Show the selected testcases")).toBeTruthy();
    expect(screen.queryByLabelText("Hide the selected testcases")).toBeNull();
  });

  it("duplicates the selection", () => {
    const f = setup();
    fireEvent.click(screen.getByLabelText("Duplicate the selected testcases"));
    expect(f.onDuplicate).toHaveBeenCalledTimes(1);
  });

  it("Delete asks again in place and only deletes on Yes", () => {
    const f = setup({ count: 3 });
    fireEvent.click(del(3));
    expect(f.onDelete).not.toHaveBeenCalled();
    expect(screen.getByText("Delete 3?")).toBeTruthy();
    fireEvent.click(screen.getByText("Yes"));
    expect(f.onDelete).toHaveBeenCalledTimes(1);
    // NOTE: back to the plain button afterwards
    expect(screen.queryByText("Delete 3?")).toBeNull();
  });

  it("Cancel keeps everything", () => {
    const f = setup({ count: 3 });
    fireEvent.click(del(3));
    fireEvent.click(screen.getByText("Cancel"));
    expect(f.onDelete).not.toHaveBeenCalled();
    expect(del(3)).toBeTruthy();
  });

  it("a question about 3 testcases does not stay open for 4", () => {
    const f = setup({ count: 3 });
    fireEvent.click(del(3));
    expect(screen.getByText("Delete 3?")).toBeTruthy();
    f.rerender(<TabSelectionBar {...f.props} count={4} />);
    expect(screen.queryByText(/Delete \d\?/)).toBeNull();
    expect(del(4)).toBeTruthy();
  });

  it("cannot delete every testcase", () => {
    setup({ count: 5, total: 5 });
    const b = del(5) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(b.title).toBe("Keep at least one testcase");
    fireEvent.click(b);
    expect(screen.queryByText("Delete 5?")).toBeNull();
  });

  it("with nothing selected there is nothing to act on", () => {
    setup({ count: 0 });
    expect((del(0) as HTMLButtonElement).disabled).toBe(true);
    expect(
      (screen.getByLabelText("Duplicate the selected testcases") as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByLabelText("Hide the selected testcases") as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
