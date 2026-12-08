import { Linking } from "react-native";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, Screen } from "@/ui/components/Screen";
import { buildInfo } from "@/services/config";
import { usePalette } from "@/ui/theme";

/** O que este APK é, de onde veio e o que ele acessa. */
export default function SobreScreen() {
  const palette = usePalette();
  const b = buildInfo();
  const commitShort = b.commit.length >= 7 && b.commit !== "local" ? b.commit.slice(0, 7) : b.commit;

  return (
    <Screen title="Sobre e transparência">
      <Body>
        Versão {b.version} (build {b.versionCode}) · commit {commitShort}
      </Body>
      <Body muted>Gerado em {b.builtAt} pelo GitHub Actions a partir do código aberto do projeto.</Body>

      <Body>O que o app acessa</Body>
      <Body muted>
        • Localização, só com o app aberto: mostrar o ponto mais próximo, guiar até ele e, depois de um pedido de ajuda, compartilhar o
        trajeto por 30 minutos.{"\n"}• Notificações: receber alertas de quem confia em você.{"\n"}• Internet: mapa, rota e alertas.
      </Body>
      <Body muted>
        Não usa câmera, microfone, contatos, arquivos nem localização em segundo plano. Não há anúncios nem rastreadores. O código do
        disfarce e a sessão ficam só neste aparelho e não entram em backup.
      </Body>

      <Body>Como conferir este APK</Body>
      <Body muted>
        Cada versão nas Releases traz o resumo SHA-256 do arquivo, a lista de permissões, a lista de bibliotecas (SBOM) e um atestado de
        origem assinado pelo GitHub, que prova de qual commit e de qual execução ele saiu. {b.signing}.
      </Body>

      {b.commit !== "local" ? (
        <ActionButton label="Ver o código deste commit" background={palette.surface} color={palette.text} onPress={() => void Linking.openURL(`${b.source}/tree/${b.commit}`)} />
      ) : null}
      {b.runUrl ? (
        <ActionButton label="Ver a execução que gerou o APK" background={palette.surface} color={palette.text} onPress={() => void Linking.openURL(b.runUrl)} />
      ) : null}
      <ActionButton label="Versões e verificação (Releases)" background={palette.surface} color={palette.text} onPress={() => void Linking.openURL(b.releases)} />
    </Screen>
  );
}
