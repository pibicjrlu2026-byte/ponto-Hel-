import { PendingPointsList } from "@/features/admin/components/PendingPointsList";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ResearchersAdmin } from "@/features/fieldwork/components/ResearchersAdmin";
import { Body, Screen } from "@/shared/ui/Screen";

export default function AdminScreen() {
  const { admin } = useAuth();
  return (
    <Screen title="Aprovar estabelecimentos">
      {admin ? (
        <>
          <PendingPointsList />
          <ResearchersAdmin />
        </>
      ) : (
        <Body>Acesso restrito.</Body>
      )}
    </Screen>
  );
}
