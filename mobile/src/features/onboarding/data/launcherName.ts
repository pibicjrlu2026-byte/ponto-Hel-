import { requireOptionalNativeModule } from "expo";
import type { AppMode } from "../domain/appMode";

type LauncherNameModule = { setBrand(brand: boolean): Promise<void> };

/** Só existe no APK (modules/launcher-name): no navegador e no iPhone é null. */
const launcher = requireOptionalNativeModule<LauncherNameModule>("LauncherName");

/**
 * Nome e ícone na lista de apps (issue #139): "Ponto Helô" só no modo estabelecimento
 * (e equipe). Para a usuária e antes de entrar numa conta, "Calculadora".
 */
export async function syncLauncherName(mode: AppMode | null): Promise<void> {
  await launcher?.setBrand(mode === "company").catch(() => undefined);
}
