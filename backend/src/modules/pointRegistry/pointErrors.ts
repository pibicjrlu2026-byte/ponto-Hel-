import { HttpError } from "../../shared/http/httpError.js";

/** Códigos que o painel usa para tirar o item da lista e fechar a edição. */
export const POINT_NOT_FOUND = { code: "POINT_NOT_FOUND_IN_DATABASE", title: "Ponto não encontrado na base de dados. Ele pode ter sido removido ou ainda não foi persistido." } as const;
export const EXTERNAL_POINT = { code: "EXTERNAL_GEOGRAPHIC_POINT", title: "Este registro refere-se apenas a um ponto geográfico externo e não possui cadastro editável na base de dados." } as const;

const notFound = ({ code, title }: { code: string; title: string }) => new HttpError(404, title, { code });
export const pointNotFound = () => notFound(POINT_NOT_FOUND);
export const externalPoint = () => notFound(EXTERNAL_POINT);
