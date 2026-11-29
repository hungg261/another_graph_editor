// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StructureBuilder } from "./StructureBuilder";
import { DEFAULT_OPTIONS, kindInfo } from "./stringStructures";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

function listen() {
  const got: unknown[] = [];
  const h = (e: Event) => got.push((e as CustomEvent).detail);
  window.addEventListener("buildstructure", h);
  return {
    got,
    stop: () => window.removeEventListener("buildstructure", h),
  };
}

describe("StructureBuilder", () => {
  it("starts with the trie example and a live count", () => {
    render(<StructureBuilder close={() => {}} currentId={0} />);
    expect((screen.getByLabelText("Input") as HTMLTextAreaElement).value).toBe(
      kindInfo("trie").example,
    );
    expect(screen.getByText(/nodes · .* edges/)).toBeTruthy();
  });

  it("Build sends the request for the open tab and closes", () => {
    const close = vi.fn();
    const l = listen();
    render(<StructureBuilder close={close} currentId={3} />);
    fireEvent.change(screen.getByLabelText("Input"), {
      target: { value: "ab" },
    });
    fireEvent.click(screen.getByText("Build"));
    l.stop();
    expect(l.got).toEqual([
      { id: 3, kind: "trie", text: "ab", options: DEFAULT_OPTIONS },
    ]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("Cancel sends nothing", () => {
    const close = vi.fn();
    const l = listen();
    render(<StructureBuilder close={close} currentId={0} />);
    fireEvent.click(screen.getByText("Cancel"));
    l.stop();
    expect(l.got).toEqual([]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("a new structure swaps an untouched example, not the user's text", () => {
    render(<StructureBuilder close={() => {}} currentId={0} />);
    const box = () => screen.getByLabelText("Input") as HTMLTextAreaElement;
    const pick = (id: string) =>
      fireEvent.change(screen.getByLabelText("Structure"), {
        target: { value: id },
      });
    pick("bitTrie");
    expect(box().value).toBe(kindInfo("bitTrie").example);
    fireEvent.change(box(), { target: { value: "2\n3" } });
    pick("trie");
    expect(box().value).toBe("2\n3");
  });

  it("shows the options of the chosen structure only", () => {
    render(<StructureBuilder close={() => {}} currentId={0} />);
    expect(screen.queryByLabelText("failure links")).toBeNull();
    fireEvent.change(screen.getByLabelText("Structure"), {
      target: { value: "ahoCorasick" },
    });
    expect(screen.getByLabelText("failure links")).toBeTruthy();
    expect(screen.getByLabelText("dictionary links")).toBeTruthy();
  });

  it("explains a refusal and disables Build", () => {
    render(<StructureBuilder close={() => {}} currentId={0} />);
    fireEvent.change(screen.getByLabelText("Structure"), {
      target: { value: "suffixTrie" },
    });
    fireEvent.change(screen.getByLabelText("Input"), {
      target: { value: "a".repeat(80) },
    });
    expect(screen.getByText(/Too big/)).toBeTruthy();
    expect((screen.getByText("Build") as HTMLButtonElement).disabled).toBe(true);
  });

  it("Edit starts from the structure already built in the tab", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<textarea id="graphInputStrings0" data-kind="bitTrie"
        data-options='{"bits":8}'>5\n6</textarea>
       <textarea id="graphInputEdges0" data-edges-mode="strings"></textarea>`,
    );
    render(<StructureBuilder close={() => {}} currentId={0} />);
    expect(
      (screen.getByLabelText("Structure") as HTMLSelectElement).value,
    ).toBe("bitTrie");
    expect((screen.getByLabelText("Input") as HTMLTextAreaElement).value).toBe(
      "5\n6",
    );
    expect((screen.getByLabelText(/Bits/) as HTMLInputElement).value).toBe("8");
  });
});
