import { useSyncExternalStore } from "react";

/**
 * "Fazer isso depois" na confirmação do e-mail: vale até fechar o app. Se o
 * envio de e-mail estiver fora do ar, o estabelecimento não fica preso numa
 * tela sem saída: entra e vê o início; só enviar o cadastro
 * do ponto continua pedindo o e-mail confirmado (regras do Firestore, issue #181).
 */
let deferred = false;
const listeners = new Set<() => void>();

export const emailDeferral = {
  get: () => deferred,
  set(value: boolean) {
    deferred = value;
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export const useEmailDeferred = (): boolean => useSyncExternalStore(emailDeferral.subscribe, emailDeferral.get, emailDeferral.get);
