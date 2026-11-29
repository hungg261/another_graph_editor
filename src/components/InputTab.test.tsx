// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { InputTab } from "./InputTab";

afterEach(cleanup);

function setup(onDuplicate = vi.fn()) {
  render(
    <InputTab
      key={2}
      tabId={2}
      positionIdx={0}
      currentId={2}
      tabs={[2]}
      setTabs={() => {}}
      setCurrentId={() => {}}
      setTestCases={() => {}}
      hidden={false}
      setHiddenTabs={() => {}}
      onDuplicate={onDuplicate}
    />,
  );
  return onDuplicate;
}

describe("InputTab", () => {
  it("has a Duplicate button that names its tab", () => {
    const onDuplicate = setup();
    fireEvent.click(screen.getByLabelText("Duplicate this testcase"));
    expect(onDuplicate).toHaveBeenCalledWith(2);
  });

  it("a lone tab cannot be deleted, but can be duplicated", () => {
    setup();
    expect(screen.queryByText("𝖷")).toBeNull();
    expect(screen.getByLabelText("Duplicate this testcase")).toBeTruthy();
  });
});
