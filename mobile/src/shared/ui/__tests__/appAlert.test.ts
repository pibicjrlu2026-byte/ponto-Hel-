import { Platform } from "react-native";
import { appAlertStore, showAlert } from "../appAlert";
import { confirmDialog } from "../confirm";

describe("avisos e o disfarce", () => {
  const os = Platform.OS;
  beforeAll(() => void (Platform.OS = "web"));
  afterAll(() => void (Platform.OS = os));

  it("com a calculadora na tela nada aparece: pergunta vira cancelar, aviso espera ela voltar", async () => {
    const answer = confirmDialog({ title: "Cancelar o alerta?", message: "", confirmLabel: "Cancelar alerta" });
    expect(appAlertStore.current()?.title).toBe("Cancelar o alerta?");
    appAlertStore.cover(true);
    expect(appAlertStore.current()).toBeNull();
    await expect(answer).resolves.toBe(false);
    showAlert("Alerta enviado");
    expect(appAlertStore.current()).toBeNull();
    appAlertStore.cover(false);
    expect(appAlertStore.current()?.title).toBe("Alerta enviado");
  });
});
