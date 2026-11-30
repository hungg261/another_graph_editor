/* NOTE: <<- Summary ->>
 * The small rules behind selecting several testcase tabs: which tabs a click
 * selects, what is left after deleting some, which tab becomes the current
 * one. Pure, so the tab row only has to apply the answers.
 */

export function toggleSelected(sel: Set<number>, id: number): Set<number> {
  const next = new Set(sel);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

// NOTE: every tab from `anchor` to `id` (either direction, in tab order) is
// added to what was already selected
export function rangeSelected(
  tabs: number[],
  anchor: number | undefined,
  id: number,
  base: Set<number>,
): Set<number> {
  const to = tabs.indexOf(id);
  const from = anchor === undefined ? -1 : tabs.indexOf(anchor);
  if (to < 0) return base;
  if (from < 0) return new Set([...base, id]);
  const next = new Set(base);
  for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
    next.add(tabs[i]);
  }
  return next;
}

export const allSelected = (tabs: number[]): Set<number> => new Set(tabs);

export function invertSelected(tabs: number[], sel: Set<number>): Set<number> {
  return new Set(tabs.filter((t) => !sel.has(t)));
}

// NOTE: what is left, and which tab is current, once `removed` are deleted.
// The current tab stays when it survives, otherwise the nearest tab before
// it, otherwise the first one after it. undefined: nothing would be left.
export function afterDelete(
  tabs: number[],
  current: number,
  removed: Set<number>,
): { tabs: number[]; current: number } | undefined {
  const left = tabs.filter((t) => !removed.has(t));
  if (left.length === 0) return undefined;
  if (!removed.has(current) || !tabs.includes(current)) {
    return { tabs: left, current: left.includes(current) ? current : left[0] };
  }
  const at = tabs.indexOf(current);
  const before = tabs.slice(0, at).filter((t) => !removed.has(t));
  const after = tabs.slice(at + 1).filter((t) => !removed.has(t));
  return {
    tabs: left,
    current: before.length > 0 ? before[before.length - 1] : after[0],
  };
}

// NOTE: hides the selection, or shows it again when every one is hidden
export function hideToggle(
  hidden: Set<number>,
  sel: Set<number>,
): Set<number> {
  const next = new Set(hidden);
  const allHidden = sel.size > 0 && [...sel].every((t) => hidden.has(t));
  for (const t of sel) {
    if (allHidden) next.delete(t);
    else next.add(t);
  }
  return next;
}

export const allHidden = (hidden: Set<number>, sel: Set<number>): boolean =>
  sel.size > 0 && [...sel].every((t) => hidden.has(t));
