import { Field } from "@/shared/ui/Screen";

export function InviteCodeField({ value, onChangeText, testID = "invite-code" }: { value: string; onChangeText: (value: string) => void; testID?: string }) {
  return <Field label="Código de convite" value={value} onChangeText={onChangeText} maxLength={16} autoCapitalize="characters" autoCorrect={false} testID={testID} />;
}
