import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { usePaged } from "@/shared/hooks/usePaged";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText } from "@/shared/ui/Screen";
import { usePalette } from "@/shared/ui/theme";
import { REQUEST_STATE_LABEL, requestOutcome, requestRecipients, type AlertHistoryRepository, type SentRequest } from "../domain/history";
import { useSentAlerts } from "../hooks/useSentAlerts";
import { ServiceRatingForm } from "./ServiceRatingForm";

const NONE: SentRequest[] = [];
type Rate = (alertId: string, rating: number, comment: string) => Promise<void>;

/** Nota dada: estrelas em texto e o comentário. */
function GivenRating({ rating, comment }: { rating: number; comment: string | null }) {
  const palette = usePalette();
  return (
    <>
      <Text testID="service-rating-given" accessibilityLabel={`Sua avaliação: ${rating} de 5`} style={[styles.rating, { color: palette.text }]}>
        Sua avaliação: <Text style={{ color: palette.primary }}>{"★".repeat(rating)}</Text>
        {"☆".repeat(5 - rating)}
      </Text>
      {comment ? <Body muted>{comment}</Body> : null}
    </>
  );
}

function SentAlertCard({ request, rate }: { request: SentRequest; rate: Rate }) {
  const palette = usePalette();
  const [rating, setRating] = useState(false);
  const when = request.createdAtMs ? new Date(request.createdAtMs).toLocaleString("pt-BR") : "";
  const outcome = requestOutcome(request);
  const point = request.point;
  return (
    <Card>
      <Text style={[styles.title, { color: palette.text }]}>{requestRecipients(request)}</Text>
      <Text style={[styles.meta, { color: palette.muted }]}>{[when, REQUEST_STATE_LABEL[request.state]].filter(Boolean).join(" · ")}</Text>
      {outcome ? <Body>{outcome}</Body> : null}
      {point?.rating ? <GivenRating rating={point.rating.rating} comment={point.rating.comment} /> : null}
      {point?.canRate && !rating ? <ActionButton testID="service-rate-open" label="Avaliar atendimento" onPress={() => setRating(true)} /> : null}
      {point?.canRate && rating ? <ServiceRatingForm alertId={point.alertId} rate={rate} /> : null}
    </Card>
  );
}

/** Pedidos de ajuda que ela enviou (issue #185). */
export function SentAlertsList({ repo }: { repo?: AlertHistoryRepository }) {
  const { state, reload, rate } = useSentAlerts(repo);
  const paged = usePaged(state.status === "ready" ? state.requests : NONE);
  if (state.status === "loading") return <SkeletonList />;
  if (state.status === "error")
    return (
      <>
        <ErrorText>Não foi possível carregar os alertas enviados.</ErrorText>
        <ActionButton label="Tentar de novo" onPress={reload} />
      </>
    );
  if (state.requests.length === 0) return <Body muted>Nenhum alerta enviado.</Body>;
  return (
    <>
      {paged.items.map((r) => <SentAlertCard key={r.key} request={r} rate={rate} />)}
      <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "700" },
  meta: { fontSize: 14 },
  rating: { fontSize: 16 },
});
