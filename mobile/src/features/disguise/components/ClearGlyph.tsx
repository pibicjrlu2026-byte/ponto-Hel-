import { View } from "react-native";

type Props = { size: number; color: string };

/**
 * O "C" da calculadora desenhado (anel aberto à direita), não escrito: igual
 * ao da tecla, mas sem texto para o navegador selecionar ao segurar.
 */
export function ClearGlyph({ size, color }: Props) {
  const stroke = Math.max(2, Math.round(size * 0.14));
  return (
    <View
      accessible={false}
      pointerEvents="none"
      style={{
        width: size * 0.8,
        height: size,
        borderRadius: size,
        borderWidth: stroke,
        borderColor: color,
        borderRightColor: "transparent",
      }}
    />
  );
}
