import { openStatus, parseHours } from "@/features/map/domain/pointFilters";
import { groupAccessibleText, HOURS_MAX_LENGTH, normalizeSchedule, parseSchedule, scheduleProblem, scheduleToHours, type WeeklySchedule } from "../weeklySchedule";

const WEEKDAYS = [1, 2, 3, 4, 5];
const commerce: WeeklySchedule = [
  { days: WEEKDAYS, open: "08:00", close: "18:00" },
  { days: [6], open: "08:00", close: "12:30" },
];
// 2026-12-07 é segunda-feira.
const at = (day: number, hh: number, mm = 0) => new Date(2026, 11, 6 + day, hh, mm);

describe("horário estruturado (issue #179)", () => {
  it("gera o texto curto que o mapa já entende", () => {
    expect(scheduleToHours(commerce)).toBe("Seg a Sex 8h às 18h; Sáb 8h às 12h30");
    expect(scheduleToHours([{ days: [0, 1, 2, 3, 4, 5, 6], open: "00:00", close: "24:00" }])).toBe("Todos os dias 24 horas");
    expect(scheduleToHours([{ days: [1, 3, 5], open: "09:00", close: "17:00" }])).toBe("Seg, Qua e Sex 9h às 17h");
    expect(scheduleToHours([{ days: [6, 0], open: "10:00", close: "22:00" }])).toBe("Sáb, Dom 10h às 22h");
    expect(groupAccessibleText(commerce[0]!)).toBe("segunda a sexta, das 8h às 18h");
  });

  it("o texto gerado é lido pelo mapa com o mesmo resultado do horário estruturado", () => {
    const samples: WeeklySchedule[] = [
      commerce,
      [{ days: [0, 1, 2, 3, 4, 5, 6], open: "00:00", close: "24:00" }],
      [{ days: [1, 3, 5], open: "09:00", close: "17:00" }],
      [{ days: [5, 6], open: "18:00", close: "02:00" }],
    ];
    for (const s of samples) {
      expect(parseHours(scheduleToHours(s))).not.toBeNull();
      for (let day = 0; day < 7; day++) {
        for (const hh of [1, 7, 9, 12, 13, 17, 19, 23]) {
          expect(openStatus(scheduleToHours(s), at(day, hh))).toBe(openStatus(null, at(day, hh), s));
        }
      }
    }
  });

  it("o mapa prefere o schedule e cai para o texto quando não há", () => {
    expect(openStatus("seg a sex 8h às 18h", at(6, 10), commerce)).toBe("aberto");
    expect(openStatus("seg a sex 8h às 18h", at(6, 10), null)).toBe("fechado");
    expect(openStatus("seg a sex 8h às 18h", at(6, 10), [{ days: [9], open: "x" }])).toBe("fechado");
    expect(openStatus(null, at(0, 10), [])).toBe("desconhecido");
  });

  it("aponta o problema antes de salvar", () => {
    expect(scheduleProblem(commerce)).toBeNull();
    expect(scheduleProblem([])).toBeNull();
    expect(scheduleProblem([{ days: [], open: "08:00", close: "18:00" }])).toMatch(/pelo menos um dia/);
    expect(scheduleProblem([...commerce, { days: [1], open: "08:00", close: "10:00" }])).toMatch(/Seg tem dois horários ao mesmo tempo/);
    expect(scheduleProblem([{ days: [1], open: "25:00", close: "18:00" }])).toMatch(/hora de abrir/);
    expect(scheduleProblem([{ days: [1], open: "08:00", close: "18" }])).toMatch(/hora de fechar/);
    expect(scheduleProblem([{ days: [1], open: "08:00", close: "08:00" }])).toMatch(/24 horas/);
    const long = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ days: [d], open: `0${d}:15`, close: `1${d}:45` }));
    expect(scheduleToHours(long).length).toBeGreaterThan(HOURS_MAX_LENGTH);
    expect(scheduleProblem(long)).toMatch(/longo demais/);
  });

  it("junta dias com o mesmo horário e lê só o formato válido do Firestore", () => {
    expect(normalizeSchedule([{ days: [5], open: "08:00", close: "18:00" }, { days: [6], open: "09:00", close: "12:00" }, { days: [1], open: "08:00", close: "18:00" }])).toEqual([
      { days: [1, 5], open: "08:00", close: "18:00" },
      { days: [6], open: "09:00", close: "12:00" },
    ]);
    expect(parseSchedule(commerce)).toEqual(commerce);
    expect(parseSchedule(undefined)).toBeNull();
    expect(parseSchedule([])).toBeNull();
    expect(parseSchedule([{ days: [7], open: "08:00", close: "18:00" }])).toBeNull();
    expect(parseSchedule([{ days: [1], open: "08:00" }])).toBeNull();
  });
});
