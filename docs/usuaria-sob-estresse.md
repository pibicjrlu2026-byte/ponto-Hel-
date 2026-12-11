# Usuária sob estresse extremo: história, propostas e gravação de áudio

Documento de análise. O que já está no app está marcado com **(feito)**. O resto é proposta para a equipe decidir.

## História de uso

> Ana está em casa. O agressor está no outro cômodo e a discussão está piorando. Ela tem o celular na mão, as mãos tremem e ela tem talvez 20 segundos sem ser vista. Ela não consegue ler textos longos nem escolher entre opções. Se ele pegar o celular, a tela não pode denunciar nada.

O que Ana precisa:
1. **Abrir sem levantar suspeita:** o app parece uma calculadora (feito).
2. **Pedir ajuda com o mínimo de toques**, sem escolher ponto, sem digitar.
3. **Saber que deu certo**, em uma frase.
4. **Ser guiada a um lugar seguro** perto e aberto (feito: depois do alerta, a rota ao ponto aberto mais perto começa).
5. **Se for obrigada a abrir o app**, ter como pedir ajuda sem que ele perceba.

### Toques hoje

| Passo | Toques |
|---|---|
| Código na calculadora + `=` | 3 a 6 (depende do código) |
| **Gerar alerta de ajuda** | 1 |
| Confirmar **Enviar** | 1 |
| **Total depois de abrir** | **2** |

O destino é escolhido sozinho (o ponto aberto mais perto), e a rota começa depois do envio.

## Propostas para a tela da usuária

Em ordem de impacto para quem está sob estresse:

1. **Código de coação que também pede ajuda.** Hoje o código de coação só mantém a calculadora fechada. Proposta: ao digitá-lo, o app envia o alerta em silêncio (sem tela, sem vibração) e mostra só o resultado da conta. É o caminho com menos toques e funciona mesmo sob vigilância.
2. **Segurar para enviar (sem diálogo).** No lugar de tocar e confirmar, segurar o botão por cerca de 2 s, com um anel enchendo. Evita o toque acidental sem exigir uma segunda decisão. O diálogo continua para leitor de tela.
3. **Botão de volume (só no app nativo).** Três toques no volume para baixo enviam o alerta com a tela apagada. O iOS na web não permite.
4. **Confirmação curta e discreta:** "Enviado. Ponto e 2 contatos avisados." em uma linha, com vibração curta. Sem tela cheia.
5. **Cancelar com o mesmo código:** se ela estiver segura, digita o código principal e toca em "Estou bem" (o cancelamento já existe, issue #146).
6. **Modo noturno forçado e brilho baixo** ao abrir pelo código de coação, para a tela não chamar atenção.
7. **Mensagem pronta para contatos por SMS** quando não há internet (o pedido já fica guardado e sai quando a rede volta, issue #75).

Tour do app **(feito)**: na primeira vez que o mapa abre, três cartões curtos ("Gerar alerta de ajuda", "Emergência: ligar 190", "Escolher outro ponto") com "Pular".

## Gravação de áudio como prova

### O que se pede
Gravar o ambiente durante o pedido de ajuda e anexar ao alerta como prova, sem alertas alarmantes de uso de microfone no aparelho.

### O que os sistemas permitem (e por que não vamos esconder o indicador)
- **iOS** mostra um ponto laranja e o nome do app na Central de Controle sempre que o microfone está em uso. **Android 12+** mostra um ícone verde e um item nas configurações rápidas.
- Esses indicadores são uma proteção de privacidade do sistema. Nenhum app pode desligá-los, e tentar contornar (gravar por outro caminho, esconder o processo) é burlar uma proteção do sistema operacional. A loja recusa o app e ele pode ser removido. **Não é uma opção.**
- **No app web do iPhone** a gravação só funciona com a tela aberta e o Safari na frente. Ao bloquear a tela ou trocar de app, ela para.
- Também não dá para gravar sem permissão: na primeira vez, o sistema pergunta.

### Como fazer de forma discreta e legítima
1. **Permissão pedida antes, com calma.** No cadastro ou nas configurações, com um texto neutro ("Gravar o som ao pedir ajuda"). Ela decide se quer. Assim, na hora da crise, não aparece pedido de permissão.
2. **Só depois do alerta enviado** e por tempo curto (por exemplo, 60 s), parando sozinho. Nada é gravado fora disso.
3. **O indicador vai aparecer**, mas é pequeno e não tem som. O nome que o sistema mostra é o do app ("Ponto Helô", ou o nome do disfarce se o app instalado tiver outro nome). A equipe pode avaliar trocar o nome exibido do app para algo neutro.
4. **Upload em pedaços** de 10 s, para que o que já foi gravado chegue mesmo se o celular for tomado.
5. **Integridade:** cada pedaço com hash SHA-256 e horário do servidor, guardados com o alerta, para servir de prova (cadeia de custódia).
6. **Acesso restrito:** o áudio não vai para o estabelecimento nem para os contatos. Fica cifrado e só ela (e quem ela autorizar, como a Defensoria) pode baixar. Apagado automaticamente após um prazo (política de retenção, `docs/lgpd.md`).

### Aspectos legais (Brasil)
- A gravação ambiental feita por quem participa da situação é aceita como prova pela jurisprudência (STF, RE 583.937, repercussão geral). Mesmo assim, a equipe deve confirmar com a assessoria jurídica do projeto.
- Áudio é **dado pessoal sensível** de terceiros também (o agressor, vizinhos). Pela LGPD, precisa de finalidade clara, base legal (proteção da vida, art. 11, II, "e"), minimização e retenção curta. Entra no inventário de `docs/lgpd.md` e no RIPD.

### Recomendação
Fazer em duas etapas:
1. **App nativo (Android):** gravação opcional de 60 s depois do alerta, com permissão pedida antes, upload em pedaços com hash e acesso só dela. Exige `expo-audio`, uma coleção nova (`alertEvidence`) com regras próprias e armazenamento cifrado.
2. **App web (iPhone):** a mesma gravação só enquanto a tela estiver aberta, avisando que para ao bloquear.

Nada disso foi implementado ainda: depende de decisão da equipe e da revisão jurídica e de LGPD.

## App web no iPhone: como gerar e instalar

**Gerar e publicar** (na pasta `mobile`, com as variáveis `EXPO_PUBLIC_FIREBASE_*`):

```bash
../backend/scripts/buildWebApp.sh && (cd ../backend && vercel deploy --prod)
```

**Instalar no iPhone:** abrir https://ponto-helo-api.vercel.app/app/ no Safari → Compartilhar → Adicionar à Tela de Início. **(feito)** Na primeira visita pelo navegador do celular, o app mostra esses passos sozinho (iPhone e Android) e não mostra de novo depois de "Entendi".
