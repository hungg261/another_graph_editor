import { createPortal } from "react-dom";

/* NOTE: <<- Summary ->>
 * Renders a modal into #modal-root (the last child of the themed root in
 * App), outside every stacking context created by the columns, so it always
 * paints above the sidebars and the footer. Falls back to inline rendering
 * if the root is missing.
 */
export function ModalPortal({ children }: { children: React.ReactNode }) {
  const root = document.getElementById("modal-root");
  return root === null ? <>{children}</> : createPortal(children, root);
}
