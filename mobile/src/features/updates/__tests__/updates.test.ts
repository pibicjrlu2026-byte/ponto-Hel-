import { apkUpdate, webUpdate } from "../domain/updates";

const latest = { version: "0.2.0-dev.180", versionCode: 180, commit: "abcdef1", url: "https://x/apk", publishedAt: null };

describe("aviso de atualização pendente", () => {
  it("APK atrás da última release avisa; igual ou mais novo, não", () => {
    expect(apkUpdate(172, "e812549aaaa", latest)).toEqual({ kind: "apk", latest });
    expect(apkUpdate(180, "abcdef1ffff", latest).kind).toBe("none");
    expect(apkUpdate(181, "1234567", latest).kind).toBe("none");
  });
  it("build local ou sem informação da release: não incomoda", () => {
    expect(apkUpdate(1, "local", latest).kind).toBe("none");
    expect(apkUpdate(172, "e812549", null).kind).toBe("none");
  });
  it("app web: build do servidor diferente = versão nova", () => {
    expect(webUpdate("20261212-aaa", "20261213-bbb")).toEqual({ kind: "web", build: "20261213-bbb" });
    expect(webUpdate("20261212-aaa", "20261212-aaa").kind).toBe("none");
    expect(webUpdate(undefined, "x").kind).toBe("none");
    expect(webUpdate("x", null).kind).toBe("none");
  });
});
