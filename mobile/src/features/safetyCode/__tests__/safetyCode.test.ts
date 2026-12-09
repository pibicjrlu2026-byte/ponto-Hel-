import { displayCode, formatCountdown, spokenCode, spokenCountdown, toSnapshot, viewAt } from "../domain/safetyCode";

const response = { code: "4821", previousCode: "0937", previousExpiresInS: 120, expiresInS: 1680, rotatesEveryS: 1800 };

describe("código de segurança", () => {
  it("conta o tempo até a troca a partir da hora em que chegou", () => {
    const snap = toSnapshot(response, 10_000);
    expect(viewAt(snap, 10_000)).toEqual({ code: "4821", previousCode: "0937", secondsLeft: 1680, expired: false });
    expect(viewAt(snap, 10_000 + 60_000).secondsLeft).toBe(1620);
    expect(viewAt(snap, 10_000 + 1680_000)).toMatchObject({ secondsLeft: 0, expired: true });
  });
  it("mostra o anterior só enquanto ainda vale", () => {
    const snap = toSnapshot(response, 0);
    expect(viewAt(snap, 119_000).previousCode).toBe("0937");
    expect(viewAt(snap, 120_000).previousCode).toBeNull();
    expect(viewAt(toSnapshot({ ...response, previousCode: null, previousExpiresInS: 0 }, 0), 0).previousCode).toBeNull();
  });
  it("formata para a tela e para o leitor de tela", () => {
    expect(displayCode("4821")).toBe("48 21");
    expect(spokenCode("0937")).toBe("0 9 3 7");
    expect(formatCountdown(725)).toBe("13 min");
    expect(formatCountdown(780)).toBe("13 min");
    expect(formatCountdown(60)).toBe("menos de 1 min");
    expect(formatCountdown(-3)).toBe("menos de 1 min");
    expect(formatCountdown(725)).not.toMatch(/\d:\d/);
    expect(spokenCountdown(725)).toBe("Muda em 13 minutos");
    expect(spokenCountdown(40)).toBe("Muda em menos de 1 minuto");
  });
});
