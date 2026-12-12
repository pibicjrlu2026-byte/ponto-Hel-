import type { SignInProfile } from "./profileAccess";

let intent: SignInProfile | null = null;

/**
 * Perfil escolhido no primeiro acesso ("Sou pesquisadora"): Entrar e Criar
 * conta já abrem nele. Só na memória: vale até fechar o app.
 */
export const signInIntent = {
  get: (): SignInProfile | null => intent,
  set: (p: SignInProfile | null) => {
    intent = p;
  },
};
