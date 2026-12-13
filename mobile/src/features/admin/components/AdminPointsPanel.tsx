import type { PointStatus } from "@/features/points/domain/types";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, ErrorText } from "@/shared/ui/Screen";
import { STATUS_LABEL } from "../domain/decision";
import { useAdminPoints } from "../hooks/useAdminPoints";
import { PointReviewCard } from "./PointReviewCard";

const TABS: { value: PointStatus; label: string }[] = (["pending", "liberado", "bloqueado"] as const).map((value) => ({ value, label: STATUS_LABEL[value] }));
const EMPTY: Record<PointStatus, string> = {
  pending: "Nenhum cadastro pendente.",
  liberado: "Nenhum ponto liberado.",
  bloqueado: "Nenhum ponto bloqueado.",
};

/** Aprovação de estabelecimentos com critérios e registro de cada decisão (issue #112). */
export function AdminPointsPanel() {
  const { status, setStatus, points, error, reload, dismissError } = useAdminPoints();
  return (
    <>
      <OptionGroup options={TABS} value={status} onChange={setStatus} />
      <ErrorText onDismiss={dismissError}>{error}</ErrorText>
      {points === null ? <Body muted>Carregando…</Body> : null}
      {points?.length === 0 && !error ? <Body muted>{EMPTY[status]}</Body> : null}
      {points?.map((p) => (
        <PointReviewCard key={p.id} point={p} onDecided={() => void reload()} />
      ))}
    </>
  );
}
