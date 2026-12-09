import type { ClearHistory } from "./clearHistory.js";
import type { AuthAccounts, PersonalDataStore } from "./ports.js";

/** Sai da equipe de um ponto, se fizer parte de uma (recalcula o selo do ponto). */
export type LeaveTeam = (uid: string) => Promise<void>;

export type DeleteAccountResult = { alertsAnonymized: number; contactsDeleted: number; invitesDeleted: number; devicesDeleted: number };

/**
 * Exclusão de conta pela própria pessoa (LGPD, issues #77 e #147). Tudo passa
 * pelo servidor: anonimiza os alertas enviados, apaga contatos, convites,
 * aparelhos, localização e perfil e, por último, o login. Se cair no meio, a
 * pessoa ainda consegue entrar e repetir: cada passo pode rodar de novo.
 */
export class DeleteAccount {
  constructor(
    private readonly store: PersonalDataStore,
    private readonly clearHistory: ClearHistory,
    private readonly leaveTeam: LeaveTeam,
    private readonly auth: AuthAccounts,
  ) {}

  async execute(uid: string): Promise<DeleteAccountResult> {
    const { alertsAnonymized } = await this.clearHistory.execute(uid);
    const contactsDeleted = await this.store.deleteContacts(uid);
    const invitesDeleted = await this.store.deleteInvitesFrom(uid);
    const devicesDeleted = await this.store.deleteDevices(uid);
    await this.leaveTeam(uid);
    await this.store.deleteProfile(uid);
    await this.auth.deleteUser(uid);
    return { alertsAnonymized, contactsDeleted, invitesDeleted, devicesDeleted };
  }
}
