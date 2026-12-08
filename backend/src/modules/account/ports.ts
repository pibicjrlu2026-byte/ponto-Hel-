export type Role = "user" | "company";
export type Profile = { uid: string; name: string; role: Role };

export interface ProfileRepository {
  get(uid: string): Promise<Profile | null>;
  /** uids dos contatos de confiança que aceitaram o convite. */
  contactsOf(uid: string): Promise<string[]>;
}

/** Equipe do projeto: quem tem documento em admins/{uid}. */
export interface AdminDirectory {
  isAdmin(uid: string): Promise<boolean>;
}
