/** Tempo sem tocar na tela até o app da usuária voltar para a calculadora (issue #140). */
export const IDLE_LOCK_MS = 3 * 60_000;

/**
 * Pedidos para não trancar por tempo sem uso, por exemplo durante a rota até
 * um ponto, quando ela só olha o mapa. Cada pedido devolve a função que o solta.
 */
export function createKeepUnlocked() {
  let holds = 0;
  return {
    hold(): () => void {
      holds++;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        holds--;
      };
    },
    isHeld: () => holds > 0,
  };
}

export const keepUnlocked = createKeepUnlocked();
