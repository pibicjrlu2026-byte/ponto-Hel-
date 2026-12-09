import { KEYBOARD_GAP, scrollToReveal } from "../keyboardReveal";

describe("scrollToReveal", () => {
  it("não rola quando o campo já está acima do teclado", () => {
    expect(scrollToReveal(100, 50, 600)).toBe(0);
  });
  it("rola o bastante para o campo e a folga ficarem acima do teclado", () => {
    expect(scrollToReveal(560, 56, 520)).toBe(560 + 56 + KEYBOARD_GAP - 520);
  });
  it("arredonda para cima", () => {
    expect(scrollToReveal(500.2, 50, 520, 0)).toBe(31);
  });
});
