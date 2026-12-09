// Página do link de redefinição de senha (issue #154). Neutra de propósito: sem
// nome do app no título nem no texto. O token vem depois do # (não vai para o
// servidor nem para o histórico) e some da barra de endereço assim que a página abre.

const MIN = 8;
const MAX = 128;

/**
 * Mesma regra do app e da API: 8 a 128 caracteres, com letras e números.
 * @param {string} senha
 * @param {string} confirmacao
 * @returns {string | null}
 */
export function problemaDaSenha(senha, confirmacao) {
  if (senha.length < MIN || senha.length > MAX) return `A senha precisa ter de ${MIN} a ${MAX} caracteres.`;
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return "Use letras e números na senha.";
  if (senha !== confirmacao) return "As duas senhas não são iguais.";
  return null;
}

const LINK_INVALIDO = "Este link não vale mais. Peça um novo na tela de entrar, em “Esqueceu a senha?”.";

/** @param {Document} doc */
function iniciar(doc) {
  const token = doc.location.hash.slice(1);
  if (token) history.replaceState(null, "", doc.location.pathname);

  const form = /** @type {HTMLFormElement} */ (doc.getElementById("form-senha"));
  const senha = /** @type {HTMLInputElement} */ (doc.getElementById("senha"));
  const confirmacao = /** @type {HTMLInputElement} */ (doc.getElementById("confirmacao"));
  const botao = /** @type {HTMLButtonElement} */ (doc.getElementById("salvar"));
  const mensagem = /** @type {HTMLElement} */ (doc.getElementById("mensagem"));

  /** @param {string} texto */
  const mostrar = (texto) => {
    mensagem.textContent = texto;
    mensagem.hidden = false;
  };

  if (!token) {
    form.hidden = true;
    mostrar(LINK_INVALIDO);
    return;
  }

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const problema = problemaDaSenha(senha.value, confirmacao.value);
    if (problema) return mostrar(problema);
    botao.disabled = true;
    botao.textContent = "Salvando…";
    try {
      const resposta = await fetch("/api/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: senha.value }),
      });
      if (resposta.ok) {
        form.hidden = true;
        senha.value = "";
        confirmacao.value = "";
        return mostrar("Senha alterada. Volte ao aplicativo e entre com a nova senha.");
      }
      if (resposta.status === 410) {
        form.hidden = true;
        return mostrar(LINK_INVALIDO);
      }
      if (resposta.status === 422) return mostrar("A senha precisa ter pelo menos 8 caracteres, com letras e números.");
      mostrar("Não foi possível salvar agora. Tente de novo em instantes.");
    } catch {
      mostrar("Sem conexão. Tente de novo.");
    } finally {
      botao.disabled = false;
      botao.textContent = "Salvar nova senha";
    }
  });
}

if (typeof document !== "undefined") iniciar(document);
