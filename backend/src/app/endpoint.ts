import { requestIdOf, traceRequest } from "../shared/observability/tracer.js";
import { toProblemResponse, UNAVAILABLE_TITLE } from "./errorMapper.js";

export type Handler = (request: Request) => Promise<Response>;

/**
 * Envolve o handler de uma rota: qualquer erro sai como problem+json seguro, e
 * toda chamada fica rastreada (log estruturado; falhas e ações concluídas no
 * registro de operações). A resposta leva o X-Request-Id para achar o registro.
 */
export function endpoint(handler: Handler, unavailableTitle = UNAVAILABLE_TITLE): Handler {
  return async (request) => {
    const startedAt = Date.now();
    const requestId = requestIdOf(request);
    let response: Response;
    let failure: unknown = null;
    try {
      response = await handler(request);
    } catch (error) {
      failure = error;
      response = toProblemResponse(error, unavailableTitle);
    }
    try {
      response.headers.set("X-Request-Id", requestId);
    } catch {
      // Cabeçalhos imutáveis (ex.: redirect): segue sem o ID.
    }
    traceRequest(request, response, startedAt, requestId, failure);
    return response;
  };
}
