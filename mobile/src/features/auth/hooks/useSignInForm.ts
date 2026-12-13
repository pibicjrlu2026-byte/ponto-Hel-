import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { LOGIN_DOCUMENTS, signInProblem } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { useAuth } from "./AuthProvider";

/**
 * Entrar: CPF ou CNPJ e senha. O perfil e os acessos de equipe são carregados
 * depois da autenticação, sem uma rota de login paralela.
 */
export function useSignInForm() {
  const { account, reload } = useAuth();
  const [document, setDocumentRaw] = useState("");
  const [invalidDocumentInput, setInvalidDocumentInput] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const setDocument = (value: string) => {
    setInvalidDocumentInput(!/^[\d\s()./-]*$/.test(value));
    setDocumentRaw(formatDocument(value, LOGIN_DOCUMENTS));
    setError(null);
  };

  const submit = useGuardedAction(async () => {
    const problem = invalidDocumentInput ? "CPF ou CNPJ inválido. Confira os números." : signInProblem(document, LOGIN_DOCUMENTS);
    setError(problem);
    if (problem) return;
    try {
      await account.signIn(DocumentId.parseForLogin(document, LOGIN_DOCUMENTS)!, password);
      await reload();
    } catch (e) {
      setError(authErrorMessage(e, "CPF ou CNPJ"));
    }
  });

  return { documents: LOGIN_DOCUMENTS, document, setDocument, password, setPassword, error, submit: submit.trigger, submitting: submit.isRunning };
}
