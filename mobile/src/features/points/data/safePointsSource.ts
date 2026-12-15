import { fetchPointsFromApi } from "./pointsApi";

/**
 * A API devolve somente a projeção pública. A lista segura já salva no aparelho
 * é o fallback offline; nunca se lê o documento completo que contém o CNPJ.
 */
export const fetchSafePoints = fetchPointsFromApi;
