import { reviewProblem } from "../domain/review";
import { trimmedOrNull } from "@/shared/validation/text";

describe("avaliação de ponto", () => {
  it("exige nota de 1 a 5", () => {
    expect(reviewProblem(null)).toMatch(/1 a 5/);
    expect(reviewProblem(0)).not.toBeNull();
    expect(reviewProblem(6)).not.toBeNull();
    expect(reviewProblem(3)).toBeNull();
  });
  it("corta o comentário no limite e descarta o vazio", () => {
    expect(trimmedOrNull("   ", 500)).toBeNull();
    expect(trimmedOrNull("  bom  ", 500)).toBe("bom");
    expect(trimmedOrNull("abcdef", 3)).toBe("abc");
  });
});
