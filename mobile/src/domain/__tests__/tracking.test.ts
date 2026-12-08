import { boundsFor, nextFrameKey } from "@/domain/framing";
import { LocationBatcher } from "@/domain/locationBatch";
import { CONSENT_VERSION, OUTCOME_TYPES } from "@/domain/models";

const fix = (lat: number, t: number) => ({ lat, lng: -35.78, accuracy: 10, recordedAt: t });

describe("LocationBatcher", () => {
  it("ignora leituras com deslocamento menor que o mínimo", () => {
    const b = new LocationBatcher({ minDistanceM: 25, maxSize: 3, maxAgeMs: 60_000 });
    expect(b.add(fix(-9.56, 0))).toBeNull();
    expect(b.add(fix(-9.56001, 1000))).toBeNull(); // ~1 m: descartada
    expect(b.add(fix(-9.5605, 2000))).toBeNull();
    expect(b.add(fix(-9.561, 3000))).toHaveLength(3); // encheu
    expect(b.flush()).toBeNull();
  });
  it("libera o lote quando fica velho e no flush", () => {
    const b = new LocationBatcher({ minDistanceM: 0, maxSize: 10, maxAgeMs: 30_000 });
    b.add(fix(-9.56, 0));
    expect(b.add(fix(-9.57, 31_000))).toHaveLength(2);
    b.add(fix(-9.58, 32_000));
    expect(b.flush()).toHaveLength(1);
  });
});

describe("enquadramento do mapa", () => {
  it("calcula o retângulo da pessoa e do ponto", () => {
    expect(boundsFor({ latitude: -9.56, longitude: -35.78 }, { latitude: -9.55, longitude: -35.77 })).toEqual({
      ne: { latitude: -9.55, longitude: -35.77 },
      sw: { latitude: -9.56, longitude: -35.78 },
    });
  });
  it("reenquadra uma vez por ponto, sem voltar para a pessoa", () => {
    expect(nextFrameKey(null, null)).toBe("pessoa");
    expect(nextFrameKey("pessoa", null)).toBeNull();
    expect(nextFrameKey("pessoa", "loja")).toBe("ponto:loja");
    expect(nextFrameKey("ponto:loja", "loja")).toBeNull();
    expect(nextFrameKey("ponto:loja", null)).toBeNull();
  });
});

describe("modelos", () => {
  it("tem versão de consentimento e tipos de desfecho", () => {
    expect(CONSENT_VERSION).toMatch(/^\d{4}-\d{2}$/);
    expect(Object.keys(OUTCOME_TYPES)).toEqual(["acolhida", "policia", "saude", "familia", "sem_contato", "outro"]);
  });
});
