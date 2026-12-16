import { useEffect, type RefObject } from "react";

/** Distância, em px, a partir da qual é arraste e não clique. */
const DRAG_THRESHOLD = 6;

/** Arrastar com o mouse e usar a roda numa lista horizontal (o navegador só desliza com o dedo). */
export function useDragScroll(ref: RefObject<unknown>): void {
  useEffect(() => {
    const host = ref.current as { getScrollableNode?: () => unknown } | null;
    const node = host?.getScrollableNode?.() as HTMLElement | undefined;
    if (!node?.addEventListener) return;
    let start: { x: number; left: number } | null = null;
    let dragged = false;
    const down = (e: PointerEvent) => {
      dragged = false;
      if (e.pointerType === "mouse" && e.button === 0) start = { x: e.clientX, left: node.scrollLeft };
    };
    const move = (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (Math.abs(dx) > DRAG_THRESHOLD) dragged = true;
      if (dragged) node.scrollLeft = start.left - dx;
    };
    const up = () => {
      start = null;
    };
    // Soltar depois de arrastar não escolhe o filtro que ficou embaixo do mouse.
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      e.preventDefault();
      e.stopPropagation();
      dragged = false;
    };
    const wheel = (e: WheelEvent) => {
      const max = node.scrollWidth - node.clientWidth;
      if (max <= 0 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const next = Math.max(0, Math.min(max, node.scrollLeft + e.deltaY));
      // No fim da lista, a roda volta a rolar a página.
      if (next === node.scrollLeft) return;
      e.preventDefault();
      node.scrollLeft = next;
    };
    node.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    node.addEventListener("click", click, true);
    node.addEventListener("wheel", wheel, { passive: false });
    return () => {
      node.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      node.removeEventListener("click", click, true);
      node.removeEventListener("wheel", wheel);
    };
  }, [ref]);
}
