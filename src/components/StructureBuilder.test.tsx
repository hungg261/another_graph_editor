// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StructureBuilder } from "./StructureBuilder";
import { DEFAULT_OPTIONS, kindInfo } from "./stringStructures";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

function listen(name: string) {
  const got: unknown[] = [];
  const h = (e: Event) => got.push((e as CustomEvent).detail);
  window.addEventListener(name, h);
  return { got, stop: () => window.removeEventListener(name, h) };
}

const box = () => screen.getByLabelText("Input") as HTMLTextAreaElement;
const pick = (id: string) =>
  fireEvent.change(screen.getByLabelText("Structure"), { target: { value: id } });

describe("StructureBuilder panel", () => {
  it("builds the trie example at once on an unbuilt tab", () => {
    const l = listen("buildstructure");
    render(<StructureBuilder close={() => {}} currentId={2} relaxed={false} setRelaxed={() => {}} />);
    l.stop();
    expect(box().value).toBe(kindInfo("trie").example);
    expect(l.got).toEqual([
      {
        id: 2,
        kind: "trie",
        text: kindInfo("trie").example,
        options: DEFAULT_OPTIONS,
        record: true,
      },
    ]);
    expect(screen.getByText(/nodes · .* edges/)).toBeTruthy();
  });

  it("keeps a graph the tab already has until something is changed", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<textarea id="graphInputEdges0" data-edges-mode="list">1 2</textarea>`,
    );
    const l = listen("buildstructure");
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    expect(l.got).toEqual([]);
    expect(screen.getByText(/already has a graph/)).toBeTruthy();
    fireEvent.change(box(), { target: { value: "ab" } });
    l.stop();
    expect(l.got).toHaveLength(1);
    expect((l.got[0] as { record: boolean }).record).toBe(true);
    expect(screen.queryByText(/already has a graph/)).toBeNull();
  });

  it("every change is sent at once; only the first one goes to Undo", () => {
    const l = listen("buildstructure");
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    fireEvent.change(box(), { target: { value: "ab" } });
    fireEvent.change(box(), { target: { value: "abc" } });
    l.stop();
    const sent = l.got as { text: string; record: boolean }[];
    expect(sent.map((d) => d.text)).toEqual([
      kindInfo("trie").example,
      "ab",
      "abc",
    ]);
    expect(sent.map((d) => d.record)).toEqual([true, false, false]);
  });

  it("a new structure swaps an untouched example, not the user's text", () => {
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    pick("bitTrie");
    expect(box().value).toBe(kindInfo("bitTrie").example);
    fireEvent.change(box(), { target: { value: "2\n3" } });
    pick("trie");
    expect(box().value).toBe("2\n3");
  });

  it("shows the options of the chosen structure only, and sends them", () => {
    const l = listen("buildstructure");
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    expect(screen.queryByLabelText("failure links")).toBeNull();
    pick("ahoCorasick");
    fireEvent.click(screen.getByLabelText("failure links"));
    l.stop();
    const last = l.got[l.got.length - 1] as {
      kind: string;
      options: { fail: boolean };
    };
    expect(last.kind).toBe("ahoCorasick");
    expect(last.options.fail).toBe(false);
    expect(screen.getByLabelText("dictionary links")).toBeTruthy();
  });

  it("explains a refusal", () => {
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    pick("suffixTrie");
    fireEvent.change(box(), { target: { value: "a".repeat(80) } });
    expect(screen.getByText(/Too big/)).toBeTruthy();
  });

  it("Done closes without touching the graph", () => {
    const close = vi.fn();
    render(<StructureBuilder close={close} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    const l = listen("buildstructure");
    fireEvent.click(screen.getByText("Done"));
    l.stop();
    expect(close).toHaveBeenCalledTimes(1);
    expect(l.got).toEqual([]);
  });

  it("Cancel tells the tab to go back (changed once something was sent)", () => {
    const close = vi.fn();
    render(<StructureBuilder close={close} currentId={6} relaxed={false} setRelaxed={() => {}} />);
    const l = listen("cancelbuild");
    fireEvent.click(screen.getByText("Cancel"));
    l.stop();
    expect(l.got).toEqual([{ id: 6, changed: true }]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("Cancel on a built tab that was not touched reports no change", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<textarea id="graphInputStrings0" data-kind="trie" data-options="{}">ab</textarea>
       <textarea id="graphInputEdges0" data-edges-mode="strings"></textarea>`,
    );
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    const l = listen("cancelbuild");
    fireEvent.click(screen.getByText("Cancel"));
    l.stop();
    expect(l.got).toEqual([{ id: 0, changed: false }]);
  });

  it("lists the structures in three groups and shows each one's options", () => {
    const l = listen("buildstructure");
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    expect(document.querySelectorAll("optgroup")).toHaveLength(3);
    pick("segmentTree");
    fireEvent.change(screen.getByLabelText("Node holds"), { target: { value: "max" } });
    pick("binaryHeap");
    fireEvent.change(screen.getByLabelText("On top"), { target: { value: "max" } });
    pick("dsu");
    fireEvent.click(screen.getByLabelText("path compression"));
    l.stop();
    const last = l.got[l.got.length - 1] as { options: Record<string, unknown> };
    expect(last.options).toMatchObject({ agg: "max", top: "max", dsuCompress: true, dsuSize: true });
    expect(screen.queryByLabelText("Node holds")).toBeNull();
  });

  it("Keep as edges asks the tab to convert, then closes", () => {
    const close = vi.fn();
    render(<StructureBuilder close={close} currentId={4} relaxed={false} setRelaxed={() => {}} />);
    const l = listen("keepasedges");
    fireEvent.click(screen.getByText("Keep as edges"));
    l.stop();
    expect(l.got).toEqual([{ id: 4 }]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("Relax is a switch that mirrors the shared setting", () => {
    const set = vi.fn();
    const { rerender } = render(
      <StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={set} />,
    );
    const sw = () => screen.getByRole("switch");
    expect(sw().getAttribute("aria-checked")).toBe("false");
    fireEvent.click(sw());
    expect(set).toHaveBeenLastCalledWith(true);
    // NOTE: turned on from Modes: the panel follows
    rerender(
      <StructureBuilder close={() => {}} currentId={0} relaxed={true} setRelaxed={set} />,
    );
    expect(sw().getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sw());
    expect(set).toHaveBeenLastCalledWith(false);
  });

  it("Arrange asks the canvas to put nodes in place", () => {
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    const arrange = vi.fn();
    window.addEventListener("arrangestrings", arrange);
    fireEvent.click(screen.getByText("Arrange"));
    window.removeEventListener("arrangestrings", arrange);
    expect(arrange).toHaveBeenCalledTimes(1);
  });

  it("starts from the structure already built in the tab, and sends nothing", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<textarea id="graphInputStrings0" data-kind="bitTrie"
        data-options='{"bits":8}'>5\n6</textarea>
       <textarea id="graphInputEdges0" data-edges-mode="strings"></textarea>`,
    );
    const l = listen("buildstructure");
    render(<StructureBuilder close={() => {}} currentId={0} relaxed={false} setRelaxed={() => {}} />);
    l.stop();
    expect(l.got).toEqual([]);
    expect(
      (screen.getByLabelText("Structure") as HTMLSelectElement).value,
    ).toBe("bitTrie");
    expect(box().value).toBe("5\n6");
    expect((screen.getByLabelText(/Bits/) as HTMLInputElement).value).toBe("8");
  });
});
