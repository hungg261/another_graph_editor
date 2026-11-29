import { describe, expect, it } from "vitest";
import { MARKERS, toggleWrap } from "./textEditing";

describe("toggleWrap", () => {
  it("wraps the selection", () => {
    expect(toggleWrap("hello world", 0, 5, "**")).toEqual({
      value: "**hello** world",
      start: 2,
      end: 7,
    });
  });

  it("inserts an empty pair with the cursor inside when nothing is selected", () => {
    expect(toggleWrap("ab", 1, 1, "~~")).toEqual({
      value: "a~~~~b",
      start: 3,
      end: 3,
    });
  });

  it("unwraps when the marker sits just outside the selection", () => {
    expect(toggleWrap("**hello** world", 2, 7, "**")).toEqual({
      value: "hello world",
      start: 0,
      end: 5,
    });
  });

  it("unwraps when the marker is part of the selection", () => {
    expect(toggleWrap("**hello** world", 0, 9, "**")).toEqual({
      value: "hello world",
      start: 0,
      end: 5,
    });
  });

  it("wrapping twice with the same selection returns the original", () => {
    const once = toggleWrap("abc", 0, 3, MARKERS.italic);
    const twice = toggleWrap(once.value, once.start, once.end, MARKERS.italic);
    expect(twice.value).toBe("abc");
  });

  it("does not mistake bold markers for italic ones", () => {
    const r = toggleWrap("**x**", 2, 3, "*");
    expect(r.value).toBe("***x***");
  });

  it("accepts a reversed selection", () => {
    expect(toggleWrap("abc", 3, 0, "*").value).toBe("*abc*");
  });
});
