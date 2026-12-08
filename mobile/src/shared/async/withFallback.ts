/**
 * Tenta a implementação principal e, se ela falhar, usa a reserva com os
 * mesmos argumentos. Usado onde o app não pode parar por causa de um único
 * serviço (pontos e rota).
 */
export function withFallback<A extends unknown[], R>(primary: (...args: A) => Promise<R>, fallback: (...args: A) => Promise<R> | R) {
  return async (...args: A): Promise<R> => {
    try {
      return await primary(...args);
    } catch {
      return fallback(...args);
    }
  };
}
