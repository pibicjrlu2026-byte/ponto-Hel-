/** Variáveis públicas falsas, as mesmas usadas pelo job do ZAP no CI. */
process.env.FIREBASE_PROJECT_ID = "demo-ponto-helo";
process.env.FIREBASE_API_KEY = "chave-de-teste";
delete process.env.FIREBASE_SERVICE_ACCOUNT;

export const realFetch = globalThis.fetch;
export const restoreFetch = () => {
  globalThis.fetch = realFetch;
};
