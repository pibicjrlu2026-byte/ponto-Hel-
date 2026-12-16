import { Body, Field } from "@/shared/ui/Screen";
import { useLoginDocument, type LoginDocumentView } from "../hooks/useLoginDocument";

const WITHOUT_VALUE: Record<Exclude<LoginDocumentView["status"], "ready">, string> = {
  loading: "Carregando…",
  missing: "Saia e entre de novo para ver",
  error: "Não deu para carregar",
};

/** Documento do login, só leitura. */
export function LoginDocumentField() {
  const { label, value, status } = useLoginDocument();
  return (
    <>
      <Field testID="conta-documento" label={label} value={status === "ready" ? value! : WITHOUT_VALUE[status]} editable={false} />
      <Body muted>É o documento que você usa para entrar. Ele não pode ser trocado.</Body>
    </>
  );
}
