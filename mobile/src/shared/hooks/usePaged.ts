import { useEffect, useMemo, useState } from "react";

/** Tamanho de página padrão de todas as listas do app. */
export const PAGE_SIZE = 5;

/** Pagina uma lista já carregada. Se a lista encolher, volta para a última página que existe. */
export function usePaged<T>(list: readonly T[], resetKey: unknown = null, size = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(list.length / size));
  useEffect(() => setPage(1), [resetKey]);
  const current = Math.min(page, pages);
  const items = useMemo(() => list.slice((current - 1) * size, current * size), [list, current, size]);
  return { items, total: list.length, page: current, pages, setPage };
}
