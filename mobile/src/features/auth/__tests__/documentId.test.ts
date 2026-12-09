import { createHash } from "node:crypto";
import { DocumentId, documentLabel, documentMaskLength, formatDocument } from "../domain/documentId";

const sha = async (t: string) => createHash("sha256").update(t).digest("hex");
const CPF = "529.982.247-25";
const CNPJ = "11.222.333/0001-81";

describe("DocumentId: CPF ou CNPJ (issue #181)", () => {
  it("detecta o tipo pela quantidade de dígitos e valida", () => {
    expect(DocumentId.parse(CPF)?.kind).toBe("cpf");
    expect(DocumentId.parse(CNPJ)?.kind).toBe("cnpj");
    expect(DocumentId.parse("11222333000181")?.digits).toBe("11222333000181");
    expect(DocumentId.parse("11.222.333/0001-80")).toBeNull();
    expect(DocumentId.parse("11.111.111/1111-11")).toBeNull();
    expect(DocumentId.parse("123")).toBeNull();
  });
  it("respeita os documentos aceitos pelo tipo de conta", () => {
    expect(DocumentId.parse(CNPJ, ["cpf"])).toBeNull();
    expect(DocumentId.parse(CPF, ["cnpj"])).toBeNull();
  });
  it("login do CNPJ em domínio próprio, igual ao da API", async () => {
    const id = await DocumentId.parse(CNPJ)!.loginId(sha);
    // Mesmo valor do teste da API (backend/test/modules/passwordReset): a recuperação acha a conta pelo CNPJ.
    expect(id).toBe("f22fe2aabe4bf9d7cc6e6a0cb669f5d9be3f6e23@cnpj.pontohelo.invalid");
    expect(id).not.toContain("11222333000181");
    expect(await DocumentId.parse(CPF)!.loginId(sha)).toBe("34ef98e717ebf24227be74dc277e4e411b66d30a@cpf.pontohelo.invalid");
  });
  it("máscara enquanto digita: CPF até 11 números, CNPJ depois", () => {
    expect(formatDocument("529982")).toBe("529.982");
    expect(formatDocument("52998224725")).toBe(CPF);
    expect(formatDocument("112223330001")).toBe("11.222.333/0001");
    expect(formatDocument("11222333000181")).toBe(CNPJ);
    expect(formatDocument("1122233300018199")).toBe(CNPJ);
    expect(formatDocument("11222333000181", ["cpf"])).toBe("112.223.330-00");
    expect(formatDocument("1122", ["cnpj"])).toBe("11.22");
  });
  it("rótulo e tamanho do campo", () => {
    expect(documentLabel(["cnpj", "cpf"])).toBe("CNPJ ou CPF");
    expect(documentLabel(["cpf"])).toBe("CPF");
    expect(documentMaskLength(["cpf"])).toBe(14);
    expect(documentMaskLength(["cpf", "cnpj"])).toBe(18);
  });
});
