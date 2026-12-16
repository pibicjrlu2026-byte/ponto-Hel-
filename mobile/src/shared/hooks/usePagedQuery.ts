import { useCallback, useEffect, useRef, useState } from "react";

type Page = { pages: number };

/**
 * Lista paginada no servidor. Guarda as páginas já vistas, carrega a anterior e
 * a próxima antes de serem pedidas e ignora resposta atrasada de outro filtro.
 * `key` identifica busca e filtros: mudou, volta para a página 1.
 */
export function usePagedQuery<R extends Page>(key: string, fetchPage: (page: number) => Promise<R>, enabled = true, initialPage = 1) {
  const [position, setPosition] = useState({ key, page: initialPage });
  const page = position.key === key ? position.page : 1;
  const [data, setData] = useState<R | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(enabled);
  const cache = useRef(new Map<string, R>());
  const running = useRef(new Map<string, Promise<R>>());
  const wanted = useRef("");
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  const get = useCallback((k: string, n: number): Promise<R> => {
    const id = `${k}#${n}`;
    const hit = cache.current.get(id);
    if (hit) return Promise.resolve(hit);
    const current = running.current.get(id);
    if (current) return current;
    const store = cache.current;
    const request = fetchRef.current(n).then((result) => {
      store.set(id, result);
      return result;
    });
    running.current.set(id, request);
    const done = () => {
      if (running.current.get(id) === request) running.current.delete(id);
    };
    request.then(done, done);
    return request;
  }, []);

  const load = useCallback(async () => {
    const id = `${key}#${page}`;
    wanted.current = id;
    setLoading(true);
    try {
      const result = await get(key, page);
      if (wanted.current !== id) return;
      setData(result);
      setError(null);
      for (const near of [page + 1, page - 1]) if (near >= 1 && near <= result.pages) void get(key, near).catch(() => undefined);
    } catch (e) {
      if (wanted.current === id) setError(e);
    } finally {
      if (wanted.current === id) setLoading(false);
    }
  }, [get, key, page]);

  useEffect(() => {
    if (enabled) void load();
    return () => {
      wanted.current = "";
    };
  }, [enabled, load]);

  /** Depois de uma mudança: esquece tudo e busca de novo a página atual. */
  const reload = useCallback(async () => {
    cache.current = new Map();
    running.current = new Map();
    await load();
  }, [load]);
  const setPage = useCallback((n: number) => setPosition({ key, page: n }), [key]);
  const dismissError = useCallback(() => setError(null), []);
  return { data, page: Math.min(page, data?.pages ?? page), setPage, loading, error, reload, dismissError };
}
