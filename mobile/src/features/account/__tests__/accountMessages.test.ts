import { accountActionError, CLEAR_HISTORY_CONFIRM, DELETE_CONFIRM } from "../domain/accountMessages";

describe("mensagens da conta (issue #147)", () => {
  it("explica o que some ao excluir e ao limpar o histórico", () => {
    expect(DELETE_CONFIRM.message).toMatch(/contatos, convites e aparelhos/);
    expect(CLEAR_HISTORY_CONFIRM.message).toMatch(/sem seu nome, sua localização e o trajeto/);
  });
  it("traduz o erro da API", () => {
    expect(accountActionError({ status: 0 })).toMatch(/Sem conexão/);
    expect(accountActionError({ status: 503 })).toMatch(/Tente de novo/);
    expect(accountActionError(new Error("x"))).toMatch(/Tente de novo/);
  });
});
