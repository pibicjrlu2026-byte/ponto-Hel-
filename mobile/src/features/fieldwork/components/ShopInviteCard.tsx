import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { INVITE_CODE_LENGTH } from "@/features/contacts/domain/invite";
import type { ShopInvite } from "../domain/shopInvite";
import { useShopInvite } from "../hooks/useShopInvite";

/** No cadastro do estabelecimento: código recebido da equipe de campo (opcional). */
export function ShopInviteCard({ onClaimed }: { onClaimed: (invite: ShopInvite) => void }) {
  const s = useShopInvite(onClaimed);
  return (
    <Card>
      <Body>Recebeu um código da equipe do projeto? Digite aqui (opcional).</Body>
      <Field label="Código do convite" value={s.code} onChangeText={s.setCode} autoCapitalize="characters" maxLength={INVITE_CODE_LENGTH} />
      <ErrorText>{s.error}</ErrorText>
      {s.message ? <Body muted>{s.message}</Body> : null}
      <ActionButton label="Usar código" busy={s.apply.isRunning} busyLabel="Conferindo…" onPress={() => void s.apply.trigger()} />
    </Card>
  );
}
