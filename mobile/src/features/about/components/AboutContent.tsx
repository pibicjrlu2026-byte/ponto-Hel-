import { Linking } from "react-native";
import { TRACKING_MINUTES } from "@/features/alerts/domain/helpMessages";
import { buildInfo, isLocalBuild, shortCommit } from "@/shared/config/buildInfo";
import { API_URL } from "@/shared/config/env";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, SectionTitle } from "@/shared/ui/Screen";

const open = (url: string) => () => void Linking.openURL(url).catch(() => undefined);

/** O que este APK é, de onde veio e o que ele acessa. */
export function AboutContent() {
  const b = buildInfo();
  return (
    <>
      <Body>
        Versão {b.version} (build {b.versionCode}) · commit {shortCommit(b.commit)}
      </Body>
      <Body muted>Gerado em {b.builtAt} pelo GitHub Actions a partir do código aberto do projeto.</Body>

      <SectionTitle>O que o app acessa</SectionTitle>
      <Body muted>
        • Localização, só com o app aberto: mostrar o ponto mais próximo, guiar até ele e, depois de um pedido de ajuda, compartilhar o
        trajeto por {TRACKING_MINUTES} minutos.{"\n"}• Notificações: receber alertas de quem confia em você.{"\n"}• Internet: mapa, rota e alertas.
      </Body>
      <Body muted>
        Não usa câmera, microfone, contatos, arquivos nem localização em segundo plano. Não há anúncios nem rastreadores. O código do
        disfarce e a sessão ficam só neste aparelho e não entram em backup.
      </Body>

      <SectionTitle>Como conferir este APK</SectionTitle>
      <Body muted>
        Cada versão nas Releases traz o resumo SHA-256 do arquivo, a lista de permissões, a lista de bibliotecas (SBOM) e um atestado de
        origem assinado pelo GitHub, que prova de qual commit e de qual execução ele saiu. {b.signing}.
      </Body>

      {!isLocalBuild(b) ? <ActionButton label="Ver o código deste commit" onPress={open(`${b.source}/tree/${b.commit}`)} /> : null}
      {b.runUrl ? <ActionButton label="Ver a execução que gerou o APK" onPress={open(b.runUrl)} /> : null}
      <ActionButton label="Versões e verificação (Releases)" onPress={open(b.releases)} />

      <SectionTitle>Seus dados e seus direitos</SectionTitle>
      <Body muted>
        O que é guardado, por quanto tempo e como pedir cópia ou exclusão (LGPD). Para apagar tudo: Minha conta → Excluir minha conta.
      </Body>
      <ActionButton testID="about-privacy" label="Política de privacidade" onPress={open(`${API_URL}/privacidade.html`)} />
      <ActionButton testID="about-terms" label="Termos de uso" onPress={open(`${API_URL}/termos.html`)} />
      <ActionButton testID="about-accessibility" label="Acessibilidade" onPress={open(`${API_URL}/acessibilidade.html`)} />
    </>
  );
}
