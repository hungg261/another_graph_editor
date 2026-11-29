/* NOTE: <<- Summary ->>
 * Pure helper for the text editor's Ctrl+B / Ctrl+I / Ctrl+Shift+X: wrap the
 * selection in a Markdown marker, or take the marker off if it is already
 * there. The textarea is updated from the returned value and selection.
 */

export interface EditResult {
  value: string;
  start: number;
  end: number;
}

export const MARKERS = { bold: "**", italic: "*", strike: "~~" } as const;

/* NOTE: for one-character markers, `**` must not count as an italic marker */
function markerBefore(value: string, at: number, marker: string): boolean {
  const n = marker.length;
  if (value.slice(at - n, at) !== marker) return false;
  return n > 1 || value[at - 2] !== marker;
}

function markerAfter(value: string, at: number, marker: string): boolean {
  const n = marker.length;
  if (value.slice(at, at + n) !== marker) return false;
  return n > 1 || value[at + 2] !== marker;
}

export function toggleWrap(
  value: string,
  start: number,
  end: number,
  marker: string,
): EditResult {
  const n = marker.length;
  const lo = Math.max(0, Math.min(start, end));
  const hi = Math.min(value.length, Math.max(start, end));

  if (lo === hi) {
    // NOTE: nothing selected: insert an empty pair and put the cursor inside
    return {
      value: value.slice(0, lo) + marker + marker + value.slice(hi),
      start: lo + n,
      end: lo + n,
    };
  }

  // NOTE: marker just outside the selection -> remove it
  if (lo >= n && markerBefore(value, lo, marker) && markerAfter(value, hi, marker)) {
    return {
      value: value.slice(0, lo - n) + value.slice(lo, hi) + value.slice(hi + n),
      start: lo - n,
      end: hi - n,
    };
  }

  // NOTE: marker inside the selection -> remove it
  const sel = value.slice(lo, hi);
  if (sel.length >= 2 * n + 1 && sel.startsWith(marker) && sel.endsWith(marker)) {
    const inner = sel.slice(n, sel.length - n);
    return {
      value: value.slice(0, lo) + inner + value.slice(hi),
      start: lo,
      end: lo + inner.length,
    };
  }

  return {
    value: value.slice(0, lo) + marker + sel + marker + value.slice(hi),
    start: lo + n,
    end: hi + n,
  };
}
