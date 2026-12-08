import { AdminPointsPanel } from "@/features/admin/components/AdminPointsPanel";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ResearchersAdmin } from "@/features/fieldwork/components/ResearchersAdmin";
import { Body, Screen } from "@/shared/ui/Screen";

export default function AdminScreen() {
  const { admin } = useAuth();
  return (
    <Screen title="Aprovar estabelecimentos">
      {admin ? (
        <>
          <AdminPointsPanel />
          <ResearchersAdmin />
        </>
      ) : (
        <Body>Acesso restrito.</Body>
      )}
    </Screen>
  );
}
