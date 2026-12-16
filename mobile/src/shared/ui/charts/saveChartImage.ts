import { File, Paths } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import type Svg from "react-native-svg";
import { IMAGE_WIDTH } from "./ChartImage";

/** Android e iPhone: gera o PNG e abre o compartilhamento do aparelho (Fotos, Drive, WhatsApp, Arquivos). */
export async function saveChartImage(svg: Svg | null, _hostId: string, name: string, height: number): Promise<string | null> {
  if (!svg || !(await isAvailableAsync())) throw new Error("Este aparelho não permite compartilhar arquivos.");
  const base64 = await new Promise<string>((resolve) => svg.toDataURL(resolve, { width: IMAGE_WIDTH, height }));
  const file = new File(Paths.cache, name);
  // No Android o texto vem quebrado em linhas.
  await file.write(base64.replace(/\s/g, ""), { encoding: "base64" });
  await shareAsync(file.uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Salvar ou enviar a imagem" });
  return null;
}
