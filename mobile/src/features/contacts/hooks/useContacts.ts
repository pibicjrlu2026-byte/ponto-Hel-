import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDialog } from "@/shared/ui/confirm";
import { firestoreContactsRepository, type ContactsRepository } from "../data/contactsRepository";
import { inviteErrorMessage, removeContactConfirm, inviteExpiresAt, type Contact, type CreatedInvite } from "../domain/invite";

export function useContacts(repo: ContactsRepository = firestoreContactsRepository) {
  const { user, profile, profileChecked } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  /** Lista que não veio não é lista vazia: sem isso a tela diria que não há ninguém. */
  const [listStatus, setListStatus] = useState<"loading" | "error" | "ready">("loading");
  const [invite, setInvite] = useState<CreatedInvite | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      setContacts(await repo.list(user.uid));
      setListStatus("ready");
    } catch {
      // Já tinha a lista: fica com ela.
      setListStatus((s) => (s === "ready" ? s : "error"));
    }
  }, [user, repo]);

  // A cada volta para a tela: alguém pode ter aceitado o convite enquanto isso.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const createInvite = useGuardedAction(async () => {
    if (!user || !profile) return;
    setError(null);
    try {
      const code = await repo.createInvite(user.uid, profile.name);
      setInvite({ code, expiresAt: inviteExpiresAt(Date.now()) });
    } catch {
      setError("Não foi possível criar o convite.");
    }
  });

  const accept = useGuardedAction(async () => {
    if (!user || !profile) return;
    setError(null);
    try {
      const from = await repo.acceptInvite(codeInput, user.uid, profile.name);
      setMessage(`Pronto: você vai receber os alertas de ${from}.`);
      setCodeInput("");
    } catch (e) {
      setError(inviteErrorMessage(e));
    }
  });

  const remove = async (contact: Contact) => {
    if (!user || !(await confirmDialog(removeContactConfirm(contact.name)))) return;
    setError(null);
    await repo.remove(user.uid, contact.uid).catch(() => setError("Não foi possível remover o contato."));
    await refresh();
  };

  const retry = () => {
    setListStatus("loading");
    void refresh();
  };

  return { ready: Boolean(user && profile), checking: Boolean(user && !profile && !profileChecked), contacts, listStatus, retry, invite, codeInput, setCodeInput, message, error, createInvite, accept, remove };
}
