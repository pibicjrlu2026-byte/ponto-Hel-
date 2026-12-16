import { useEffect, useState } from "react";
import { formatCnpj } from "@/shared/format/cnpj";
import { Body } from "@/shared/ui/Screen";
import { userAdminRepository, type AccountDocument } from "../data/userAdminRepository";

const textOf = ({ kind, document }: AccountDocument) =>
  !document ? "Documento: aparece quando a pessoa entrar de novo." : kind === "cnpj" ? `CNPJ: ${formatCnpj(document)}` : `CPF: ${document}`;

/** Documento de uma conta, para a administração. O CPF já chega do servidor só com o meio visível. */
export function AdminDocument({ uid }: { uid: string }) {
  const [text, setText] = useState("Documento: carregando…");
  useEffect(() => {
    let alive = true;
    userAdminRepository.document(uid).then((d) => alive && setText(textOf(d)), () => alive && setText("Documento: não deu para carregar."));
    return () => {
      alive = false;
    };
  }, [uid]);
  return <Body>{text}</Body>;
}
