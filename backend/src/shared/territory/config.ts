import raw from "../../../public/territorios.json" with { type: "json" };
import { parseTerritoryConfig, Territories } from "./territory.js";

/**
 * Territórios configurados em backend/public/territorios.json (o mesmo arquivo
 * que o site busca em /territorios.json e o app embute no build).
 */
export const territories = new Territories(parseTerritoryConfig(raw));
