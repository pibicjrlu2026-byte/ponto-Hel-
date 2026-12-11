import { StyleSheet, Text, View } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card } from "@/shared/ui/Screen";
import { radius, spacing, usePalette, type Palette } from "@/shared/ui/theme";
import type { ShopStage } from "../data/fieldworkApi";
import { ADHESION, canEmailInvite, canInvite, canValidate, labelOf, SHOP_TYPES, STATUS_LABEL, type MappedShop, type VisitStatus } from "../domain/visit";

type Props = {
  shop: MappedShop;
  uid: string;
  onValidate: (approved: boolean) => Promise<void>;
  onInvite: () => Promise<void>;
  /** Etapa até o mapa, calculada pela API (conta, e-mail, formação, aprovação). */
  stage?: ShopStage;
  onEmailInvite?: () => Promise<void>;
};

function statusColors(status: VisitStatus, p: Palette) {
  if (status === "validated") return { background: p.successSurface, text: p.success };
  if (status === "rejected") return { background: p.dangerSurface, text: p.danger };
  return { background: p.primarySurface, text: p.primary };
}

function StatusTag({ status }: { status: VisitStatus }) {
  const palette = usePalette();
  const colors = statusColors(status, palette);
  return (
    <View style={[styles.tag, { backgroundColor: colors.background }]}>
      <Text style={[styles.tagText, { color: colors.text }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

const visitDate = (ms: number) => (ms ? new Date(ms).toLocaleDateString("pt-BR") : "");

/** Um comércio mapeado, com as ações que a pessoa pode fazer nele. */
export function MappedShopCard({ shop, uid, onValidate, onInvite, stage, onEmailInvite }: Props) {
  const palette = usePalette();
  const approve = useGuardedAction(() => onValidate(true));
  const reject = useGuardedAction(() => onValidate(false));
  const invite = useGuardedAction(onInvite);
  const emailInvite = useGuardedAction(async () => onEmailInvite?.());
  const title = shop.shopName || labelOf(SHOP_TYPES, shop.shopType);

  return (
    <Card>
      <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
      <StatusTag status={shop.status} />
      {stage ? (
        <Text testID={`etapa-${shop.id}`} style={[styles.stage, { color: palette.text }]}>
          Etapa: {stage.label}
        </Text>
      ) : null}
      <Body muted>
        {labelOf(SHOP_TYPES, shop.shopType)} · adesão {labelOf(ADHESION, shop.adhesion)}
      </Body>
      {shop.neighborhood || shop.address ? <Body muted>{[shop.address, shop.neighborhood].filter(Boolean).join(" · ")}</Body> : null}
      {shop.notes ? <Body>{shop.notes}</Body> : null}
      <Body muted>
        Registrado por {shop.createdBy === uid ? "você" : shop.createdByName} em {visitDate(shop.visitedAtMs)}
        {shop.validatedByName ? ` · conferido por ${shop.validatedBy === uid ? "você" : shop.validatedByName}` : ""}
      </Body>

      {canValidate(shop, uid) ? (
        <>
          <ActionButton label="Confirmar dados" variant="primary" busy={approve.isRunning} busyLabel="Salvando…" onPress={() => void approve.trigger()} />
          <ActionButton label="Dados não conferem" variant="danger" busy={reject.isRunning} busyLabel="Salvando…" onPress={() => void reject.trigger()} />
        </>
      ) : null}

      {shop.pointUid ? <Body>O comércio já se cadastrou no app.</Body> : null}
      {shop.shopEmail ? <Body muted>E-mail: {shop.shopEmail}</Body> : null}
      {onEmailInvite && canEmailInvite(shop, uid) ? (
        <ActionButton
          testID={`convite-email-${shop.id}`}
          label={shop.inviteEmailSent ? "Reenviar convite por e-mail" : "Enviar convite por e-mail"}
          busy={emailInvite.isRunning}
          busyLabel="Enviando…"
          onPress={() => void emailInvite.trigger()}
        />
      ) : null}
      {shop.inviteCode && !shop.pointUid ? (
        <Text selectable style={[styles.code, { color: palette.text }]} accessibilityLabel={`Código de convite ${shop.inviteCode.split("").join(" ")}`}>
          {shop.inviteCode}
        </Text>
      ) : null}
      {canInvite(shop) ? (
        <ActionButton
          label={shop.inviteCode ? "Gerar novo código" : "Gerar convite para cadastro"}
          busy={invite.isRunning}
          busyLabel="Gerando…"
          onPress={() => void invite.trigger()}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "700" },
  stage: { fontSize: 16, fontWeight: "600" },
  tag: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  tagText: { fontSize: 14, fontWeight: "700" },
  code: { fontSize: 28, fontWeight: "700", letterSpacing: 4, textAlign: "center" },
});
