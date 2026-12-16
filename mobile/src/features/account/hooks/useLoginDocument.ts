import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { formatDocument, type DocumentKind } from "@/features/auth/domain/documentId";
import { apiRequest } from "@/shared/api/client";

type LoginDocument = { kind: DocumentKind | null; document: string | null };
export type LoginDocumentView = { label: string; value: string | null; status: "loading" | "ready" | "missing" | "error" };

/** O CPF ou CNPJ com que a pessoa entrou, completo: só a própria conta recebe. */
export function useLoginDocument(): LoginDocumentView {
  const { user } = useAuth();
  const uid = user?.uid;
  const [loaded, setLoaded] = useState<{ uid: string; data: LoginDocument | null } | null>(null);
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    const done = (data: LoginDocument | null) => alive && setLoaded({ uid, data });
    apiRequest<LoginDocument>("/api/me?action=document", { auth: true }).then(done, () => done(null));
    return () => {
      alive = false;
    };
  }, [uid]);
  // A resposta da conta anterior não vale para a atual.
  const mine = loaded?.uid === uid ? loaded : null;
  const label = mine?.data?.kind?.toUpperCase() ?? "CPF ou CNPJ";
  if (!mine) return { label, value: null, status: "loading" };
  if (!mine.data) return { label, value: null, status: "error" };
  const digits = mine.data.document;
  return { label, value: digits && formatDocument(digits), status: digits ? "ready" : "missing" };
}
