/**
 * Contato da equipe para quem não consegue entrar (issue #154): aparece em
 * "Esqueceu a senha?" quando o link não chega ou não há e-mail de recuperação.
 *
 * TODO(dona do projeto): preencher com um contato real e neutro (telefone ou
 * e-mail que não revele o app), por exemplo "(82) 90000-0000 (WhatsApp)".
 * Enquanto for null, a tela diz só "fale com a equipe do projeto".
 */
export const TEAM_CONTACT: string | null = null;

export function teamContactText(contact: string | null = TEAM_CONTACT): string {
  return contact ? `fale com a equipe: ${contact}` : "fale com a equipe do projeto";
}
