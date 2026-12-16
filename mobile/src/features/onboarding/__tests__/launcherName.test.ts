import { readFileSync } from "node:fs";
import { join } from "node:path";

const mockSetBrand = jest.fn(async (_brand: boolean) => undefined);
let mockModule: { setBrand: typeof mockSetBrand } | null = { setBrand: mockSetBrand };
jest.mock("expo", () => ({ requireOptionalNativeModule: () => mockModule }));

const load = (): typeof import("../data/launcherName") => {
  let loaded!: typeof import("../data/launcherName");
  jest.isolateModules(() => (loaded = jest.requireActual("../data/launcherName")));
  return loaded;
};

describe("nome na lista de apps (issue #139)", () => {
  beforeEach(() => {
    mockSetBrand.mockClear();
    mockModule = { setBrand: mockSetBrand };
  });

  it.each([
    ["user", false],
    [null, false],
    ["company", true],
  ] as const)("modo %s: marca visível = %s", async (mode, brand) => {
    await load().syncLauncherName(mode);
    expect(mockSetBrand).toHaveBeenCalledWith(brand);
  });

  it("sem o módulo nativo ou com erro, não quebra o app", async () => {
    mockSetBrand.mockRejectedValueOnce(new Error("sistema recusou"));
    await expect(load().syncLauncherName("company")).resolves.toBeUndefined();
    mockModule = null;
    await expect(load().syncLauncherName("company")).resolves.toBeUndefined();
  });
});

type Alias = { $: Record<string, string> };
type Manifest = { manifest: { application: { $: Record<string, string>; activity: { $: Record<string, string>; "intent-filter": unknown[] }[]; "activity-alias"?: Alias[] }[] } };
const { neutralManifest } = jest.requireActual("../../../../plugins/withNeutralLauncher") as { neutralManifest: (m: Manifest, pkg: string) => Manifest };

describe("manifesto do Android com nome neutro", () => {
  const filter = (action: string, category: string) => ({ action: [{ $: { "android:name": action } }], category: [{ $: { "android:name": category } }] });
  const deepLink = filter("android.intent.action.VIEW", "android.intent.category.BROWSABLE");
  const manifest = (): Manifest => ({
    manifest: {
      application: [
        {
          $: { "android:label": "@string/app_name" },
          activity: [{ $: { "android:name": ".MainActivity" }, "intent-filter": [filter("android.intent.action.MAIN", "android.intent.category.LAUNCHER"), deepLink] }],
        },
      ],
    },
  });

  it("só o atalho neutro nasce ligado, e rodar de novo não duplica", () => {
    const app = neutralManifest(neutralManifest(manifest(), "a.b"), "a.b").manifest.application[0]!;
    expect(app.$["android:label"]).toBe("Calculadora");
    expect(app.activity[0]!["intent-filter"]).toEqual([deepLink]);
    expect(app["activity-alias"]!.map(({ $ }) => [$["android:name"], $["android:label"], $["android:enabled"]])).toEqual([
      ["a.b.LauncherNeutral", "Calculadora", "true"],
      ["a.b.LauncherBrand", "Ponto Helô", "false"],
    ]);
  });

  it("o módulo nativo usa os mesmos nomes de atalho", () => {
    const kotlin = readFileSync(join(process.cwd(), "modules/launcher-name/android/src/main/java/expo/modules/launchername/LauncherNameModule.kt"), "utf8");
    expect(kotlin).toContain('NEUTRAL = "LauncherNeutral"');
    expect(kotlin).toContain('BRAND = "LauncherBrand"');
  });
});
