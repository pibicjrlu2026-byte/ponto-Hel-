import { AccessibilityInfo } from "react-native";

/** Lê a mensagem no leitor de tela (TalkBack/VoiceOver), sem mudar o foco. */
export function announce(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}
