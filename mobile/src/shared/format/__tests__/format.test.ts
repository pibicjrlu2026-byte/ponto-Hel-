import { formatCpf, isValidCpf } from "@/features/auth/domain/cpf";
import { formatCnpj, isValidCnpj, maskCnpj } from "../cnpj";
import { formatCpf as sharedFormatCpf } from "../cpf";
import { isValidPhone, maskPhone, PHONE_MASK_LENGTH } from "../phone";
import { isValidTime, maskTime, timeToMinutes } from "../time";

describe("máscaras e validações compartilhadas (issue #179)", () => {
  it("o caminho antigo do CPF continua exportando as mesmas funções", () => {
    expect(formatCpf).toBe(sharedFormatCpf);
    expect(isValidCpf("529.982.247-25")).toBe(true);
  });

  it("CNPJ: máscara enquanto digita e validação", () => {
    expect(maskCnpj("11")).toBe("11");
    expect(maskCnpj("112")).toBe("11.2");
    expect(maskCnpj("112223")).toBe("11.222.3");
    expect(maskCnpj("112223330")).toBe("11.222.333/0");
    expect(maskCnpj("1122233300018")).toBe("11.222.333/0001-8");
    expect(maskCnpj("11222333000181999")).toBe("11.222.333/0001-81");
    expect(isValidCnpj(maskCnpj("11222333000181"))).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(formatCnpj("123")).toBe("123");
  });

  it("telefone: fixo com 10 dígitos e celular com 11, com DDD", () => {
    expect(maskPhone("")).toBe("");
    expect(maskPhone("8")).toBe("(8");
    expect(maskPhone("823")).toBe("(82) 3");
    expect(maskPhone("8233334444")).toBe("(82) 3333-4444");
    expect(maskPhone("82999998888")).toBe("(82) 99999-8888");
    expect(maskPhone("82 99999-8888 77")).toBe("(82) 99999-8888");
    expect(maskPhone("82999998888").length).toBe(PHONE_MASK_LENGTH);
    expect(isValidPhone("(82) 3333-4444")).toBe(true);
    expect(isValidPhone("(82) 99999-8888")).toBe(true);
    expect(isValidPhone("(82) 89999-8888")).toBe(false);
    expect(isValidPhone("(82) 9333-4444")).toBe(false);
    expect(isValidPhone("(20) 3333-4444")).toBe(false);
    expect(isValidPhone("3333-4444")).toBe(false);
  });

  it("hora: máscara 00:00 e validação", () => {
    expect(maskTime("8")).toBe("8");
    expect(maskTime("080")).toBe("08:0");
    expect(maskTime("0830")).toBe("08:30");
    expect(isValidTime("08:30")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
    expect(isValidTime("24:00", true)).toBe(true);
    expect(isValidTime("23:60")).toBe(false);
    expect(isValidTime("8:30")).toBe(false);
    expect(timeToMinutes("08:30")).toBe(510);
  });
});
