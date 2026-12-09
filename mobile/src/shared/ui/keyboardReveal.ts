/** Folga entre o campo focado e o topo do teclado. */
export const KEYBOARD_GAP = 24;

/**
 * Quanto rolar para o campo focado ficar acima do teclado: 0 se ele já aparece.
 * Tudo em coordenadas da janela, então o cabeçalho da tela não atrapalha a conta.
 */
export function scrollToReveal(fieldTop: number, fieldHeight: number, keyboardTop: number, gap = KEYBOARD_GAP): number {
  return Math.max(0, Math.ceil(fieldTop + fieldHeight + gap - keyboardTop));
}
