import { parseTerritoryConfig, Territories } from "../../src/shared/territory/territory.js";

/** Dois territórios de teste: o padrão (Maceió) e um segundo, só por configuração (issue #119). */
export const TWO_TERRITORIES_RAW = {
  default: "maceio-parte-alta",
  territories: [
    {
      id: "maceio-parte-alta",
      name: "Parte alta de Maceió (AL)",
      center: { lat: -9.5605, lng: -35.7845 },
      zoom: { app: 13, web: 11 },
      areaRadiusKm: 25,
      alertRadiusKm: 5,
      timeZone: "America/Maceio",
      timeZoneLabel: "Horário de Maceió",
      services: [{ name: "Polícia Militar", phone: "190" }],
    },
    {
      id: "arapiraca-teste",
      name: "Arapiraca (AL), teste",
      center: { lat: -9.7525, lng: -36.6611 },
      zoom: { app: 14, web: 12 },
      areaRadiusKm: 15,
      alertRadiusKm: 2,
      timeZone: "America/Maceio",
    },
  ],
};

export const twoTerritories = () => new Territories(parseTerritoryConfig(TWO_TERRITORIES_RAW));
