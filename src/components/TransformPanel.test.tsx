// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Graph } from "../types";
import { TransformPanel } from "./TransformPanel";
import { BuilderModeSwitch } from "./BuilderModeSwitch";
import { TransformResult } from "./graphTransforms";

afterEach(cleanup);

// NOTE: 1-2, 2-3 (a path), as the tab would hold it
function path(): Graph {
  return {
    nodes: ["⋅1", "⋅2", "⋅3"],
    adj: new Map(),
    rev: new Map(),
    edges: ["⋅1 ⋅2 0", "⋅2 ⋅3 0"],
    selfLoops: [],
    edgeLabels: new Map(),
    nodeLabels: new Map(),
    nodeWeights: new Map(),
  };
}

const pick = (id: string) =>
  fireEvent.change(screen.getByLabelText("Transformation"), { target: { value: id } });

describe("TransformPanel", () => {
  it("describes the tab and previews the first transformation", () => {
    render(<TransformPanel graph={path()} directed={false} close={() => {}} create={() => {}} replace={() => {}} />);
    expect(screen.getByText(/This tab: 3 nodes · 2 edges · undirected/)).toBeTruthy();
    // NOTE: the complement of a path on 3 nodes is the one missing edge
    expect(screen.getByText(/Result: 3 nodes · 1 edges/)).toBeTruthy();
  });

  it("Open in new tab hands over the result and the empty label symbol", () => {
    const create = vi.fn();
    render(<TransformPanel graph={path()} directed={false} close={() => {}} create={create} replace={() => {}} />);
    fireEvent.click(screen.getByText("Open in new tab"));
    expect(create).toHaveBeenCalledTimes(1);
    const [r, empty] = create.mock.calls[0] as [TransformResult, string];
    expect(r.edges).toEqual([["1", "3", ""]]);
    expect(empty).toBe("_");
  });

  it("Replace this tab hands over the result and keeps the panel open", () => {
    const replace = vi.fn();
    const close = vi.fn();
    render(<TransformPanel graph={path()} directed={false} close={close} create={() => {}} replace={replace} />);
    fireEvent.click(screen.getByText("Replace this tab"));
    expect(replace).toHaveBeenCalledTimes(1);
    const [r, empty] = replace.mock.calls[0] as [TransformResult, string];
    expect(r.edges).toEqual([["1", "3", ""]]);
    expect(empty).toBe("_");
    expect(close).not.toHaveBeenCalled();
  });

  it("a transformation the graph cannot take says why and cannot be opened", () => {
    const create = vi.fn();
    render(<TransformPanel graph={path()} directed={false} close={() => {}} create={create} replace={() => {}} />);
    expect(screen.getByText(/Condensation.*needs directed/)).toBeTruthy();
    pick("condensation");
    expect(screen.getByText(/Needs a directed graph/)).toBeTruthy();
    const open = screen.getByText("Open in new tab") as HTMLButtonElement;
    expect(open.disabled).toBe(true);
    fireEvent.click(open);
    expect(create).not.toHaveBeenCalled();
    expect((screen.getByText("Replace this tab") as HTMLButtonElement).disabled).toBe(true);
  });

  it("follows the directed setting", () => {
    const { rerender } = render(
      <TransformPanel graph={path()} directed={false} close={() => {}} create={() => {}} replace={() => {}} />,
    );
    pick("transpose");
    expect(screen.getByText(/Needs a directed graph/)).toBeTruthy();
    rerender(<TransformPanel graph={path()} directed={true} close={() => {}} create={() => {}} replace={() => {}} />);
    expect(screen.getByText(/Result: 3 nodes · 2 edges/)).toBeTruthy();
    // NOTE: the bridge tree and the block-cut tree now need the other setting
    expect(screen.getAllByText(/needs undirected/)).toHaveLength(2);
  });

  it("shows the notes and an empty tab", () => {
    render(<TransformPanel graph={path()} directed={false} close={() => {}} create={() => {}} replace={() => {}} />);
    expect(screen.getByText("Weights are dropped.")).toBeTruthy();
    cleanup();
    render(<TransformPanel graph={undefined} directed={false} close={() => {}} create={() => {}} replace={() => {}} />);
    expect(screen.getAllByText(/no graph yet/).length).toBeGreaterThan(0);
  });

  it("Close closes", () => {
    const close = vi.fn();
    render(<TransformPanel graph={path()} directed={false} close={close} create={() => {}} replace={() => {}} />);
    fireEvent.click(screen.getByText("Close"));
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("BuilderModeSwitch", () => {
  it("marks the current half and switches", () => {
    const set = vi.fn();
    render(<BuilderModeSwitch mode="text" setMode={set} />);
    expect(screen.getByRole("tab", { name: "From text" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "From graph" }).getAttribute("aria-selected")).toBe("false");
    fireEvent.click(screen.getByRole("tab", { name: "From graph" }));
    expect(set).toHaveBeenCalledWith("graph");
  });
});
