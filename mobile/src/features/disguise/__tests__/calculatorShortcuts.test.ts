import { dialShortcut } from "../domain/dialShortcut";

describe("atalhos da calculadora travada", () => {
  it('190 ou 180 e "=" oferecem a ligação (issue #145)', () => {
    expect(dialShortcut("190")).toBe("190");
    expect(dialShortcut("180")).toBe("180");
    for (const other of ["", "19", "1900", "1+190", "181", "4821"]) expect(dialShortcut(other)).toBeNull();
  });
});
