import { ALERT_CHANNEL, channelPlan, LEGACY_CHANNELS, POINT_ALERT_CHANNEL } from "../domain/channels";

describe("canais de aviso (issue #142)", () => {
  it("no celular de quem só pede ajuda não cria canal e apaga os antigos", () => {
    expect(channelPlan("user", false)).toEqual({ create: [], remove: [...LEGACY_CHANNELS] });
    expect(channelPlan(undefined, false).create).toEqual([]);
  });
  it("estabelecimento, equipe e contato recebem os canais neutros", () => {
    for (const plan of [channelPlan("company", false), channelPlan("user", true)]) {
      expect(plan.create.map((c) => c.id)).toEqual([ALERT_CHANNEL, POINT_ALERT_CHANNEL]);
      expect(plan.remove).toEqual(["alertas", "alertas-ponto"]);
    }
  });
  it("nomes não revelam o app nem o motivo", () => {
    for (const c of channelPlan("company", true).create) expect(c.name).not.toMatch(/ajuda|alerta|Ponto Hel|perigo/i);
    expect(channelPlan("company", true).create.find((c) => c.id === POINT_ALERT_CHANNEL)?.sound).toBeNull();
  });
  it("IDs iguais aos do servidor", () => {
    expect([ALERT_CHANNEL, POINT_ALERT_CHANNEL]).toEqual(["avisos", "avisos-discretos"]);
  });
});
