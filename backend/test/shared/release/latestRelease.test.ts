import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { latestApk, parseReleaseTitle, resetReleaseCache } from "../../../src/shared/release/latestRelease.js";

beforeEach(resetReleaseCache);

describe("última versão do APK", () => {
  it("lê versão, número da build e commit do título da release", () => {
    assert.deepEqual(parseReleaseTitle("APK de teste 0.2.0-dev.172 (main, e812549)"), { version: "0.2.0-dev.172", versionCode: 172, commit: "e812549" });
    assert.equal(parseReleaseTitle("qualquer coisa"), null);
  });

  it("consulta o GitHub uma vez e guarda por 10 minutos", async () => {
    let calls = 0;
    const fake = (async () => {
      calls++;
      return new Response(JSON.stringify({ name: "APK de teste 0.2.0-dev.180 (main, abcdef1)", published_at: "2026-12-12T15:00:00Z" }));
    }) as unknown as typeof fetch;
    const a = await latestApk(fake, 1000);
    const b = await latestApk(fake, 2000);
    assert.equal(calls, 1);
    assert.equal(a?.versionCode, 180);
    assert.deepEqual(a, b);
    await latestApk(fake, 1000 + 11 * 60 * 1000);
    assert.equal(calls, 2);
  });

  it("GitHub fora do ar: sem versão, sem erro", async () => {
    const down = (async () => {
      throw new Error("rede");
    }) as unknown as typeof fetch;
    assert.equal(await latestApk(down, 0), null);
  });
});
