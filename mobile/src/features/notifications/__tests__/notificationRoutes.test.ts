import { playsSound, routeForNotification } from "../data/notificationRoutes";

describe("notificações", () => {
  it("abre a tela certa pelo tipo", () => {
    expect(routeForNotification({ type: "alert" })).toBe("/alertas");
    expect(routeForNotification({ type: "outro" })).toBeNull();
    expect(routeForNotification(null)).toBeNull();
  });
  it("alerta do estabelecimento não toca som; o do contato toca", () => {
    expect(playsSound({ type: "alert", toType: "company" })).toBe(false);
    expect(playsSound({ type: "alert", toType: "contact" })).toBe(true);
    expect(playsSound({ type: "training" })).toBe(true);
    expect(playsSound(undefined)).toBe(true);
  });
});
