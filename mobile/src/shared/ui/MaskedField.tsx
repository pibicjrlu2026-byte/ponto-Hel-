import type { TextInputProps } from "react-native";
import { Field } from "./Screen";

type Props = Omit<TextInputProps, "accessibilityLabel" | "value" | "onChangeText" | "maxLength"> & {
  label: string;
  value: string;
  onChangeText: (masked: string) => void;
  /** Recebe o texto digitado e devolve com a máscara (ex.: maskPhone). */
  mask: (text: string) => string;
  /** Tamanho do texto já com a máscara (ex.: PHONE_MASK_LENGTH). */
  maskLength: number;
};

/** Campo que aplica a máscara enquanto a pessoa digita (CPF, CNPJ, telefone, hora). */
export function MaskedField({ mask, maskLength, onChangeText, keyboardType = "number-pad", ...props }: Props) {
  return <Field {...props} keyboardType={keyboardType} maxLength={maskLength} onChangeText={(text) => onChangeText(mask(text))} />;
}
