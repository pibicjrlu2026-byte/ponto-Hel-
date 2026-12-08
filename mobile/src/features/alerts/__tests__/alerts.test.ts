import { alertIdFor, alertLocation, alertTitle, helpTargets, newAlertAnnouncement, newestFirst, toIncomingAlert } from "../domain/incomingAlert";
import { describeRecipients, helpResultAnnouncement, helpResultNotice } from "../domain/helpMessages";
import { LocationBatcher } from "../domain/locationBatch";
import { OUTCOME_TYPES } from "../domain/types";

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

describe("alertas recebidos", () => {
  it("tem os tipos de desfecho aceitos pelas regras", () => {
    expect(Object.keys(OUTCOME_TYPES)).toEqual(["acolhida", "policia", "saude", "familia", "sem_contato", "outro"]);
  });

  it("converte o documento tolerando campos ausentes e ordena do mais novo", () => {
    const older = toIncomingAlert("a", { fromName: "Ana", toType: "contact", status: "open", createdAt: { toDate: () => new Date(1000) } });
    const newer = toIncomingAlert("b", { fromName: "Bia", toType: "company", status: "closed", lat: -9.5, lng: -35.7, outcome: "ok", outcomeType: "acolhida", createdAt: { toDate: () => new Date(2000) } });
    expect(older).toMatchObject({ lat: null, lng: null, outcome: null, outcomeType: null });
    expect(newestFirst([older, newer]).map((a) => a.id)).toEqual(["b", "a"]);
    expect(alertLocation(newer)).toEqual({ latitude: -9.5, longitude: -35.7 });
    expect(alertLocation(older)).toBeNull();
    expect(toIncomingAlert("c", { fromName: "C", createdAt: null }).createdAt).toBeNull();
  });

  it("nunca mostra o nome da vítima ao estabelecimento", () => {
    const antigo = toIncomingAlert("d", { fromName: "Ana Souza", toType: "company", toUid: "loja", status: "open" });
    expect(antigo.fromName).toBeNull();
    expect(antigo.toUid).toBe("loja");
    expect(alertTitle(antigo)).toBe("Pedido de ajuda no seu ponto");
    expect(newAlertAnnouncement(antigo)).not.toMatch(/Ana/);
    const contato = toIncomingAlert("e", { fromName: "Ana", toType: "contact", toUid: "bia", status: "open" });
    expect(alertTitle(contato)).toBe("Ana pediu ajuda");
    expect(newAlertAnnouncement(contato)).toBe("Novo alerta: Ana pediu ajuda.");
    expect(alertTitle({ toType: "contact", fromName: null })).toBe("Pedido de ajuda");
  });

  it("monta destinatários e IDs idempotentes", () => {
    const targets = helpTargets("loja", ["bia"]);
    expect(targets).toEqual([{ type: "company", uid: "loja" }, { type: "contact", uid: "bia" }]);
    expect(helpTargets(null, [])).toEqual([]);
    expect(alertIdFor("k1", targets[1]!)).toBe("k1_bia");
  });
});

describe("mensagens do pedido de ajuda", () => {
  it("descreve quem será avisado", () => {
    expect(describeRecipients(true, 2)).toBe("o ponto mais próximo e 2 contatos");
    expect(describeRecipients(false, 1)).toBe("1 contato");
    expect(describeRecipients(true, 0)).toBe("o ponto mais próximo");
    expect(describeRecipients(true, 1, true)).toBe("o ponto para onde você está indo e 1 contato");
  });
  it("conta o resultado na tela e no leitor de tela", () => {
    expect(helpResultNotice({ sent: 0, failed: 0 }).title).toBe("Ninguém para avisar");
    expect(helpResultNotice({ sent: 1, failed: 2 })).toEqual({ title: "Alerta enviado em parte", message: "1 enviado, 2 falharam. Ligue para o 190 se puder." });
    expect(helpResultNotice({ sent: 2, failed: 0 }).message).toMatch(/^2 destinatários avisados\. .*30 minutos/);
    expect(helpResultAnnouncement({ sent: 2, failed: 0 })).toBe("Alerta enviado para 2 destinatários.");
    expect(helpResultAnnouncement({ sent: 0, failed: 1 })).toMatch(/não enviado/);
  });
});
