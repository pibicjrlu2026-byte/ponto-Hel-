/**
 * Sem internet, o Firestore segura a gravação sem responder; o tempo-limite
 * devolve o controle (a gravação continua na fila do Firestore enquanto o app
 * estiver aberto).
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}
