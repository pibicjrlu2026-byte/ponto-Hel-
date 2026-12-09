import { emptyAnswers, profilesFor, shouldInvite, susScore, SUS_STATEMENTS, toSurveyDoc, type Answers } from "../domain/survey";

const all = (pattern: number[]): Answers => SUS_STATEMENTS.map((_, i) => pattern[i % pattern.length] as 1 | 2 | 3 | 4 | 5);

describe("questionário de usabilidade (issue #117)", () => {
  it("tem as 10 afirmações da SUS", () => {
    expect(SUS_STATEMENTS).toHaveLength(10);
  });

  it("calcula a nota SUS", () => {
    expect(susScore(all([5, 1]))).toBe(100);
    expect(susScore(all([1, 5]))).toBe(0);
    expect(susScore(all([4, 2]))).toBe(75);
    expect(susScore(emptyAnswers())).toBeNull();
  });

  it("perfis que a conta pode escolher", () => {
    expect(profilesFor("company", false, false)).toEqual(["estabelecimento"]);
    expect(profilesFor("user", false, false)).toEqual(["usuaria"]);
    expect(profilesFor("user", true, true)).toEqual(["usuaria", "estabelecimento", "estudante"]);
    expect(profilesFor(null, true, true)).toEqual([]);
  });

  it("convida só em build de teste, com conta, depois de algum uso e uma vez", () => {
    const base = { enabled: true, verified: true, answered: false, opens: 3 };
    expect(shouldInvite(base)).toBe(true);
    expect(shouldInvite({ ...base, enabled: false })).toBe(false);
    expect(shouldInvite({ ...base, verified: false })).toBe(false);
    expect(shouldInvite({ ...base, answered: true })).toBe(false);
    expect(shouldInvite({ ...base, opens: 2 })).toBe(false);
  });

  it("monta o documento sem nada que identifique a pessoa", () => {
    const doc = toSurveyDoc({ profile: "usuaria", answers: all([4, 2]), liked: "  Fácil  ", improve: "", appVersion: "0.3.0", territory: "maceio-parte-alta" });
    expect(doc).toEqual({ profile: "usuaria", appVersion: "0.3.0", territory: "maceio-parte-alta", answers: all([4, 2]), liked: "Fácil" });
    expect(Object.keys(doc!)).not.toEqual(expect.arrayContaining(["uid", "name"]));
    const incompleta = emptyAnswers();
    expect(toSurveyDoc({ profile: "usuaria", answers: incompleta, liked: "", improve: "", appVersion: "0.3.0", territory: "x" })).toBeNull();
    expect(toSurveyDoc({ profile: "usuaria", answers: all([3]), liked: "x".repeat(600), improve: "", appVersion: "", territory: "x" })).toMatchObject({ appVersion: "dev", liked: "x".repeat(500) });
  });
});
