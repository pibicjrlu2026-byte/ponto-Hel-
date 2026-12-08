import { buildInfo, isLocalBuild, shortCommit } from "../buildInfo";

jest.mock("expo-constants", () => ({ expoConfig: { version: "0.2.0", extra: { build: { commit: "abcdef1234", versionCode: 7 } } } }));

describe("informações do build", () => {
  it("lê o que o app.config.ts gravou e completa o resto", () => {
    const b = buildInfo();
    expect(b).toMatchObject({ version: "0.2.0", versionCode: 7, commit: "abcdef1234", builtAt: "local", runUrl: "" });
    expect(b.releases).toMatch(/\/releases$/);
    expect(isLocalBuild(b)).toBe(false);
  });
  it("encurta o commit sem mexer no build local", () => {
    expect(shortCommit("abcdef1234")).toBe("abcdef1");
    expect(shortCommit("local")).toBe("local");
    expect(shortCommit("abc")).toBe("abc");
  });
});
