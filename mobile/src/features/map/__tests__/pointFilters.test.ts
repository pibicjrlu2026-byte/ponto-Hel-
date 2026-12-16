import type { SafePoint } from "@/features/points/domain/types";
import {
  activityOptions,
  filterPoints,
  isOpenAt,
  listByDistance,
  listSummary,
  nearestOpenPoint,
  NO_FILTER,
  openStatus,
  parseHours,
} from "../domain/pointFilters";

/** 2026-12-07 é uma segunda-feira (dia 1); `at(0, 10)` é domingo às 10h. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, 6 + day, hour, minute);

const open = (hours: string, day: number, hour: number, minute = 0) => {
  const schedule = parseHours(hours);
  if (!schedule) throw new Error(`não leu: ${hours}`);
  return isOpenAt(schedule, at(day, hour, minute));
};

const point = (over: Partial<SafePoint>): SafePoint => ({
  id: "p",
  name: "Ponto",
  activity: null,
  address: null,
  hours: null,
  schedule: null,
  phone: null,
  training: null,
  latitude: -9.56,
  longitude: -35.78,
  ...over,
});

describe("horário de funcionamento (texto livre do cadastro)", () => {
  it("entende o exemplo do formulário: seg a sáb, 7h às 20h", () => {
    expect(open("seg a sáb, 7h às 20h", 1, 7)).toBe(true);
    expect(open("seg a sáb, 7h às 20h", 6, 19, 59)).toBe(true);
    expect(open("seg a sáb, 7h às 20h", 6, 20)).toBe(false);
    expect(open("seg a sáb, 7h às 20h", 0, 10)).toBe(false);
    expect(open("seg a sáb, 7h às 20h", 3, 6, 59)).toBe(false);
  });

  it("aceita minutos, hífen, nomes completos e vários grupos", () => {
    expect(open("Segunda a sexta 08:30-18:00", 5, 8, 30)).toBe(true);
    expect(open("Segunda a sexta 08:30-18:00", 5, 8, 29)).toBe(false);
    expect(open("seg-sex 8h30 às 18h; sáb 8h às 12h", 6, 11)).toBe(true);
    expect(open("seg-sex 8h30 às 18h; sáb 8h às 12h", 6, 13)).toBe(false);
    expect(open("Terça-feira a domingo, 10h às 22h", 0, 21)).toBe(true);
    expect(open("Terça-feira a domingo, 10h às 22h", 1, 12)).toBe(false);
  });

  it("intervalo de almoço, todos os dias, sem dias e dias depois do horário", () => {
    expect(open("seg a sex 8h às 12h e 14h às 18h", 2, 13)).toBe(false);
    expect(open("seg a sex 8h às 12h e 14h às 18h", 2, 15)).toBe(true);
    expect(open("todos os dias, 6h às 22h", 0, 7)).toBe(true);
    expect(open("7h às 19h", 0, 8)).toBe(true);
    expect(open("8h às 18h, seg a sex", 6, 9)).toBe(false);
    expect(open("8h às 18h, seg a sex", 4, 9)).toBe(true);
  });

  it("24 horas e horário que passa da meia-noite", () => {
    expect(open("24h", 3, 3)).toBe(true);
    expect(open("Aberto 24 horas", 0, 23, 59)).toBe(true);
    expect(open("sex e sáb, 18h às 2h", 6, 1)).toBe(true);
    expect(open("sex e sáb, 18h às 2h", 0, 1)).toBe(true);
    expect(open("sex e sáb, 18h às 2h", 1, 1)).toBe(false);
    expect(open("sex e sáb, 18h às 2h", 5, 17)).toBe(false);
  });

  it("sem horário legível fica como desconhecido, nunca como aberto", () => {
    for (const text of [null, "", "horário comercial", "seg a sex", "25h às 30h", "quando der"]) expect(parseHours(text)).toBeNull();
    expect(openStatus("horário comercial", at(1, 10))).toBe("desconhecido");
    expect(openStatus("seg a sex 8h às 18h", at(1, 10))).toBe("aberto");
    expect(openStatus("seg a sex 8h às 18h", at(0, 10))).toBe("fechado");
  });
});

describe("filtros e lista dos pontos (issue #114)", () => {
  const padaria = point({ id: "padaria", name: "Padaria Sol", activity: "padaria", hours: "seg a sáb, 6h às 20h", latitude: -9.57 });
  const farmacia = point({ id: "farmacia", name: "Farmácia Lua", activity: "Farmácia", hours: "24h", latitude: -9.6 });
  const farmacia2 = point({ id: "farmacia2", name: "Drogaria", activity: " farmacia ", hours: null, latitude: -9.561 });
  const semTipo = point({ id: "bar", name: "Bar", activity: null, hours: "18h às 2h", latitude: -9.58 });
  const all = [padaria, farmacia, farmacia2, semTipo];

  it("tipos de comércio sem repetir (acento e caixa não importam), em ordem alfabética", () => {
    expect(activityOptions(all)).toEqual([
      { value: "farmacia", label: "Farmácia" },
      { value: "padaria", label: "Padaria" },
    ]);
  });

  it("filtra por tipo e por aberto agora", () => {
    const domingo10h = at(0, 10);
    expect(filterPoints(all, NO_FILTER, domingo10h)).toEqual(all);
    expect(filterPoints(all, { activities: ["farmacia"], openNow: false }, domingo10h).map((p) => p.id)).toEqual(["farmacia", "farmacia2"]);
    expect(filterPoints(all, { activities: [], openNow: true }, domingo10h).map((p) => p.id)).toEqual(["farmacia"]);
    expect(filterPoints(all, { activities: [], openNow: true }, at(1, 10)).map((p) => p.id)).toEqual(["padaria", "farmacia"]);
    expect(filterPoints(all, { activities: ["padaria"], openNow: true }, domingo10h)).toEqual([]);
  });

  it("aberto agora usa o horário estruturado quando o ponto tem (issue #179)", () => {
    const sabado = point({ id: "sabado", hours: "seg a sex 8h às 18h", schedule: [{ days: [6], open: "08:00", close: "12:00" }] });
    expect(filterPoints([sabado], { activities: [], openNow: true }, at(6, 10)).map((p) => p.id)).toEqual(["sabado"]);
    expect(filterPoints([sabado], { activities: [], openNow: true }, at(1, 10))).toEqual([]);
  });

  it("ordena do mais perto ao mais longe; sem localização, em ordem alfabética", () => {
    const me = { latitude: -9.56, longitude: -35.78 };
    const byDistance = listByDistance(all, me);
    expect(byDistance.map((l) => l.point.id)).toEqual(["farmacia2", "padaria", "bar", "farmacia"]);
    expect(byDistance[0]!.distance).toBeGreaterThan(100);
    expect(byDistance[0]!.distance).toBeLessThan(120);
    const byName = listByDistance(all, null);
    expect(byName.map((l) => l.point.name)).toEqual(["Bar", "Drogaria", "Farmácia Lua", "Padaria Sol"]);
    expect(byName.every((l) => l.distance === null)).toBe(true);
  });

  it("resumo para o leitor de tela", () => {
    expect(listSummary(3, true, false)).toBe("3 pontos, do mais perto ao mais longe.");
    expect(listSummary(1, false, false)).toBe("1 ponto, em ordem alfabética.");
    expect(listSummary(0, true, true)).toBe("Nenhum ponto com esses filtros.");
  });
});

describe("ponto do alerta sem ponto escolhido: o aberto mais perto", () => {
  const me = { latitude: -9.56, longitude: -35.78 };
  const pertoFechado = point({ id: "perto", hours: "seg a sex, 8h às 12h", latitude: -9.561 });
  const longeAberto = point({ id: "longe", hours: "seg a sáb, 7h às 20h", latitude: -9.58 });
  const semHorario = point({ id: "sem", latitude: -9.57 });

  it("prefere o aberto agora, mesmo mais longe", () => {
    expect(nearestOpenPoint(me, [pertoFechado, semHorario, longeAberto], at(1, 15))?.item.id).toBe("longe");
  });
  it("sem nenhum aberto, vai para o mais perto sem horário informado; depois, o mais perto de todos", () => {
    expect(nearestOpenPoint(me, [pertoFechado, semHorario, longeAberto], at(0, 22))?.item.id).toBe("sem");
    expect(nearestOpenPoint(me, [pertoFechado, longeAberto], at(0, 22))?.item.id).toBe("perto");
  });
  it("sem pontos, nenhum", () => {
    expect(nearestOpenPoint(me, [], at(1, 15))).toBeNull();
  });
});
