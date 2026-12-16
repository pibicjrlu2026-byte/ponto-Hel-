import * as Clipboard from "expo-clipboard";
import { Platform, Share } from "react-native";

export type ShareOutcome = "shared" | "copied" | "dismissed";
type WebShare = { share?: (data: { title: string; text: string }) => Promise<void> };

/** Abre o compartilhamento do aparelho. Navegador sem ele: copia a mensagem e avisa que copiou. */
export async function shareText(title: string, message: string): Promise<ShareOutcome> {
  if (Platform.OS !== "web") return (await Share.share({ title, message })).action === Share.dismissedAction ? "dismissed" : "shared";
  const web = typeof navigator === "undefined" ? null : (navigator as unknown as WebShare);
  if (web?.share) {
    try {
      await web.share({ title, text: message });
      return "shared";
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return "dismissed";
    }
  }
  await Clipboard.setStringAsync(message);
  return "copied";
}
