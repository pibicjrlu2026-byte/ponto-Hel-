import { ResearcherRequests } from "@/features/fieldwork/components/ResearcherRequests";
import { AccessCodes } from "./AccessCodes";
import { UsersList } from "./UsersList";

/** Contas (lista e edição) ou permissões (códigos e pedidos de acesso). Só administração. */
export function UsersAdmin({ view }: { view: "list" | "permissions" }) {
  if (view === "list") return <UsersList />;
  return (
    <>
      <AccessCodes />
      <ResearcherRequests />
    </>
  );
}
