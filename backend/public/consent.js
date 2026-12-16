// @ts-check
/** Aviso de cookies (página inicial e mapa) e saída rápida (mapa). */

/** Mesma chave do app (mobile/src/features/privacy/data/storageNotice.ts): quem leu aqui não vê de novo lá. */
const NOTICE_KEY = "ph.privacidade.v1";

/**
 * Saída rápida (issue #141): troca a página por um site neutro sem deixar esta
 * no "voltar" do navegador. Também com a tecla Esc.
 * Sem JavaScript, o link ainda leva ao site neutro.
 */
const sair = /** @type {HTMLAnchorElement | null} */ (document.getElementById("sair-rapido"));
function quickExit(/** @type {Event} */ event) {
  if (!sair) return;
  event.preventDefault();
  location.replace(sair.href);
}
sair?.addEventListener("click", quickExit);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") quickExit(event);
});

const notice = /** @type {HTMLElement} */ (document.getElementById("aviso-privacidade"));

function noticeSeen() {
  try {
    return localStorage.getItem(NOTICE_KEY) !== null;
  } catch {
    return false;
  }
}

notice.hidden = noticeSeen();
document.getElementById("aceitar-privacidade")?.addEventListener("click", () => {
  notice.hidden = true;
  try {
    // Só a data em que o aviso foi lido: nada sobre a pessoa nem sobre o que ela viu.
    localStorage.setItem(NOTICE_KEY, new Date().toISOString());
  } catch {
    // Armazenamento bloqueado: o aviso volta na próxima visita.
  }
});
