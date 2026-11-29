// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GraphInfo, TestCaseStats } from "../types";
import { GraphStats } from "./GraphStatsPanel";

const stat = (id: number, n: number, m: number): TestCaseStats =>
  ({
    id,
    n,
    m,
    minIn: 0,
    maxIn: 1,
    minOut: 0,
    maxOut: 1,
    minDeg: 1,
    maxDeg: 2,
    components: 1,
    selfLoops: 0,
    multiEdges: 0,
    connected: true,
    tree: true,
    forest: true,
    bipartite: true,
    dag: true,
  }) as TestCaseStats;

const info = (...stats: TestCaseStats[]) => ({ stats }) as unknown as GraphInfo;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("GraphStats", () => {
  it("is folded by default and says the size in one line", () => {
    render(<GraphStats info={info(stat(1, 5, 4))} directed={false} />);
    expect(screen.getByText("n=5 m=4")).toBeTruthy();
    expect(screen.queryByText("connected")).toBeNull();
    expect(screen.getByRole("button").getAttribute("aria-expanded")).toBe("false");
  });

  it("counts the testcases when there are several", () => {
    render(<GraphStats info={info(stat(1, 5, 4), stat(2, 3, 2))} directed={false} />);
    expect(screen.getByText("2 testcases")).toBeTruthy();
  });

  it("opens, shows every testcase, and remembers it", () => {
    const { unmount } = render(
      <GraphStats info={info(stat(1, 5, 4), stat(2, 3, 2))} directed={false} />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getAllByText("connected")).toHaveLength(2);
    expect(screen.getByText("#2")).toBeTruthy();
    expect(screen.queryByText("2 testcases")).toBeNull();
    unmount();
    render(<GraphStats info={info(stat(1, 5, 4))} directed={false} />);
    expect(screen.getByText("connected")).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    expect(screen.queryByText("connected")).toBeNull();
  });

  it("shows nothing without a graph", () => {
    const { container } = render(<GraphStats info={undefined} directed={false} />);
    expect(container.textContent).toBe("");
  });
});
