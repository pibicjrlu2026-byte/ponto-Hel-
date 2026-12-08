import { toProblemResponse, UNAVAILABLE_TITLE } from "./errorMapper.js";

export type Handler = (request: Request) => Promise<Response>;

/** Envolve o handler de uma rota para que qualquer erro saia como problem+json seguro. */
export function endpoint(handler: Handler, unavailableTitle = UNAVAILABLE_TITLE): Handler {
  return async (request) => {
    try {
      return await handler(request);
    } catch (error) {
      return toProblemResponse(error, unavailableTitle);
    }
  };
}
