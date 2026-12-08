/** Erro que já sabe virar resposta HTTP; o título é seguro para mostrar ao usuário. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly title: string,
    readonly extra: Record<string, unknown> = {},
    readonly headers: Record<string, string> = {},
  ) {
    super(title);
  }
}
