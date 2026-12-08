import { InviteError } from "@/features/contacts/domain/invite";

/** Alguém da equipe do ponto, como a dona vê. */
export type StaffMember = { uid: string; name: string };

/** Ponto em que a pessoa trabalha. */
export type Membership = { pointUid: string; pointName: string };

/** staffInvites/{code} (espelha firebase/firestore.rules). */
export type StaffInviteDoc = { pointUid: string; pointName: string; createdAt: Date; expiresAt: Date };

/** staff/{uid}: criado pela própria pessoa ao aceitar o convite. */
export type StaffDoc = { pointUid: string; name: string; inviteCode: string; createdAt: Date };

/** Confere o convite antes de gravar, para a tela dizer o motivo certo. */
export function checkStaffInvite(invite: StaffInviteDoc | null, myUid: string, now: number): StaffInviteDoc {
  if (!invite) throw new InviteError("Código inválido.");
  if (invite.pointUid === myUid) throw new InviteError("Esse código é do seu ponto. Envie para quem trabalha com você.");
  if (invite.expiresAt.getTime() <= now) throw new InviteError("Código vencido. Peça um novo.");
  return invite;
}

export const sortByName = (staff: StaffMember[]) => [...staff].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
