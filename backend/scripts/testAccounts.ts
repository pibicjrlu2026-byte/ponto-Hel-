/**
 * Contas de teste de pontos de acolhimento, com login próprio, para testar a
 * geolocalização com lugares reais do Santos Dumont. Parte pura, sem Firebase.
 * Os CNPJs são inventados: dígitos válidos, raiz 99999901 a 99999905.
 */
import { ACCREDITATION_CRITERIA } from "../src/modules/accreditation/criteria.js";
import { APPROVED_STATUS, type ScheduleGroup } from "../src/modules/points/point.js";
import type { SeedContext } from "./testPointsSeed.js";

/** Marca gravada em points/{uid} e users/{uid}; o "delete" apaga só o que tem esta marca. */
export const TEST_ACCOUNTS_SEED = "test-accounts-v1";
const SEED_ACTOR = "seed-script";

export type TestAccount = {
  name: string;
  cnpj: string;
  activity: string;
  address: string;
  phone: string;
  hours: string;
  schedule: ScheduleGroup[];
  lat: number;
  lng: number;
  /** false: a rua foi encontrada, mas não o número. */
  exact: boolean;
};

const at = (days: number[], open: string, close: string): ScheduleGroup => ({ days, open, close });

export const TEST_ACCOUNTS: readonly TestAccount[] = [
  {
    name: "CT Marquinhos Mota", cnpj: "99999901000104", activity: "Academia de musculação e crossfit", phone: "",
    address: "Rua Cidade Universitária, s/n, Santos Dumont, Maceió - AL, 57075-120",
    hours: "Seg a Sex 5h às 22h; Sáb 7h às 12h", schedule: [at([1, 2, 3, 4, 5], "05:00", "22:00"), at([6], "07:00", "12:00")],
    lat: -9.5593358, lng: -35.7849655, exact: true,
  },
  {
    name: "VERUS", cnpj: "99999902000140", activity: "Sorveteria e cafeteria", phone: "",
    address: "Rua Rosa Cruz, 22, Santos Dumont, Maceió - AL, 57075-012",
    hours: "Ter a Qui e Sáb, Dom 15h30 às 22h30; Sex 15h30 às 23h30", schedule: [at([2, 3, 4, 6, 0], "15:30", "22:30"), at([5], "15:30", "23:30")],
    lat: -9.5624341, lng: -35.7842228, exact: true,
  },
  {
    name: "Doca's", cnpj: "99999903000195", activity: "Loja de roupas", phone: "(82) 99395-3699",
    address: "Tv. Elizeu Gomes de Sena, 12, Santos Dumont, Maceió - AL, 57083-410",
    hours: "Seg a Sáb 8h às 12h; Seg a Qui e Sáb 14h às 17h30; Sex 13h às 17h30",
    schedule: [at([1, 2, 3, 4, 5, 6], "08:00", "12:00"), at([1, 2, 3, 4, 6], "14:00", "17:30"), at([5], "13:00", "17:30")],
    lat: -9.563867, lng: -35.7826617, exact: true,
  },
  {
    name: "Elegance", cnpj: "99999904000130", activity: "Loja de roupas femininas", phone: "(82) 98722-1927",
    address: "Tv. Elizeu Gomes de Sena, Santos Dumont, Maceió - AL, 57071-150",
    hours: "Seg a Sáb 9h às 17h", schedule: [at([1, 2, 3, 4, 5, 6], "09:00", "17:00")],
    lat: -9.5629, lng: -35.7825, exact: false,
  },
  {
    name: "Mercadinho Show de Preço", cnpj: "99999905000184", activity: "Minimercado", phone: "",
    address: "Rua Supervisor Ivaldo Ferino, 7, Santos Dumont, Maceió - AL, 57075-585",
    hours: "Seg a Sáb 7h às 19h; Dom 7h às 12h30", schedule: [at([1, 2, 3, 4, 5, 6], "07:00", "19:00"), at([0], "07:00", "12:30")],
    lat: -9.5621728, lng: -35.7844056, exact: true,
  },
];

/** Aparece no mapa público e ninguém fez a formação: o ramo avisa que é um cadastro de teste. */
export const publicActivity = (a: TestAccount) => `${a.activity} · cadastro de teste`;

export function testAccountPoint<T>(a: TestAccount, ctx: SeedContext<T>) {
  return {
    name: a.name,
    cnpj: a.cnpj,
    activity: publicActivity(a),
    address: a.address,
    phone: a.phone,
    hours: a.hours,
    schedule: a.schedule,
    lat: a.lat,
    lng: a.lng,
    territory: ctx.territory,
    status: APPROVED_STATUS,
    createdAt: ctx.timestamp(ctx.now),
    training: { version: ctx.protocolVersion, completedAt: ctx.timestamp(ctx.now), score: 100, dueAt: null },
    seed: TEST_ACCOUNTS_SEED,
  };
}

export function testAccountDecision<T>(ctx: SeedContext<T>) {
  return {
    status: APPROVED_STATUS,
    criteria: ACCREDITATION_CRITERIA.map((c) => c.id),
    reason: "Conta de teste criada pelo script seed-test-accounts.",
    previousStatus: "pending",
    adminUid: SEED_ACTOR,
    adminName: null,
    at: ctx.timestamp(ctx.now),
  };
}
