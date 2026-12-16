# LGPD no Ponto Helô

> **Aviso:** este documento organiza as práticas do projeto e foi escrito pela equipe técnica. **Não é parecer jurídico.** Antes do uso real com o público, ele deve ser revisado por uma pessoa com formação em Direito (por exemplo, a assessoria jurídica da instituição de ensino ou da FAPEAL).

Referências: Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018), Marco Civil da Internet (Lei 12.965/2014), Estatuto da Criança e do Adolescente (ECA, Lei 8.069/1990) e Lei Brasileira de Inclusão (LBI, Lei 13.146/2015). Issue de origem: #77.

**Adaptação.** A issue #77 foi escrita para o plano antigo (site web com Supabase em `sa-east-1`). O projeto hoje é um **app Android (Expo/React Native)**, uma **API na Vercel** e o **Firestore em São Paulo (`southamerica-east1`)** no plano gratuito Spark do Firebase. Tudo abaixo descreve essa arquitetura real. O protótipo web em `web/` é legado e não guarda dados de ninguém.

## 1. Inventário de dados

"Exclusão de conta" é a opção **Minha conta → Excluir conta** do app (veja a seção 3).

| Dado | Onde fica | Para quê | Por quanto tempo |
|---|---|---|---|
| Login (resumo SHA-256 do CPF com sal, em formato de e-mail `…@cpf.pontohelo.invalid`) e senha | Firebase Authentication (Google) | Entrar na conta; uma conta por CPF. | Até a exclusão da conta |
| Documento do login `users/{uid}/private/document`: CPF ou CNPJ **cifrado** (AES-256-GCM), gravado ao criar a conta ou ao entrar | Firestore (só servidor) | Mostrar à própria pessoa o documento da conta, completo. A administração vê o CPF só pelo meio (`•••.456.789-••`); pesquisadoras não veem | Até a exclusão da conta |
| Perfil `users/{uid}`: nome, papel-base (usuária ou estabelecimento), versão e data do termo aceito, data de criação | Firestore, São Paulo | Identificar quem pede ajuda para o ponto e os contatos; provar o consentimento | Até a exclusão da conta |
| Acesso administrativo/pesquisadora (`admins/{uid}`, `researchers/{uid}`): UID, concessor e data; nome no acesso de pesquisadora | Firestore (só servidor/equipe) | Autorizar funções administrativas e de campo | Enquanto o acesso existir; removido ao revogar |
| Código de pesquisadora (`researcherCodes/{id}`): hash e salt, validade, estado, UID emissor e, após resgate, UID e horário de uso | Firestore (só servidor) | Conceder acesso individual, de uso único, a pesquisadora | Até expirar; a rotina diária remove códigos vencidos |
| Convite de admin (`adminInvitations/{id}`): hash e salt do código, hash salgado do CPF vinculado, validade, estado, emissor e, após resgate, UID e horário de uso | Firestore (só servidor) | Permitir que a pessoa crie a própria conta e senha com CPF autorizado para administração | 24 horas; a rotina diária remove os vencidos |
| Auditoria de bootstrap do primeiro admin (`adminAudit/{id}`): conta Google do operador, ação e horário; `system/adminBootstrap` guarda somente o estado, o ID derivado do convite e os horários | Firestore (só servidor/equipe autorizada) | Registrar quem autorizou a emissão do primeiro convite e impedir repetição do bootstrap | A trilha segue a retenção dos registros administrativos; não há expiração automática configurada |
| Registro de operações `opsEvents/{id}`: request ID, rota, método, status, duração, horário, mensagem sanitizada; tipo de conta, aparelho e sistema (sem modelo), cidade aproximada pela rede (nunca GPS nem IP) e nomes dos campos enviados (nunca valores); UID só de conta da equipe ou de ponto, nunca da usuária; estado de revisão, UID da revisora e horário | Firestore (só servidor; a administração consulta) | Diagnóstico, rastreabilidade e triagem de incidentes | **30 dias**; a rotina diária apaga eventos vencidos |
| Senha do primeiro login `firstAccess/{uid}`: senha provisória cifrada, CNPJ, quem cadastrou | Firestore (só servidor) | Entregar o acesso ao ponto cadastrado pela equipe | Até o primeiro login do ponto ou a exclusão da conta |
| Rascunhos de cadastro `pointDrafts/{id}`: o que foi preenchido do ponto, etapa e autoria | Firestore (só servidor; só quem começou e a administração veem) | Continuar um cadastro interrompido | Até concluir ou descartar; **90 dias** sem mudança |
| Contatos de confiança `users/{uid}/contacts/{uid}`: nome do contato, código do convite, data | Firestore | Avisar os contatos num pedido de ajuda | Até a pessoa ou o contato removerem |
| Convites `invites/{código}`: uid e nome de quem convidou, validade | Firestore | Aceitar um contato de confiança | 2 dias de validade; a rotina diária apaga os vencidos |
| Aparelhos `users/{uid}/devices`: plataforma, token de push | Firestore | Enviar a notificação de alerta (FCM) | Até sair da conta, o token ficar inválido ou a conta ser excluída |
| Acessos `users/{uid}/private/sessions`: rótulo do aparelho ("Chrome · Android"), entrada, último acesso e saída | Firestore (só a API lê; a pessoa vê em Aparelhos conectados) | Reconhecer e encerrar acessos à própria conta | Enquanto conectado; depois de sair, **90 dias** no histórico, ou até excluir a conta |
| Última localização `users/{uid}/private/location`: latitude, longitude, precisão, horário | Firestore (só a API lê) | Conferir se a próxima leitura de GPS é plausível (antifraude) | **24 h** sem atualização; a rotina diária apaga |
| E-mail de recuperação `users/{uid}/private/recovery`: e-mail e data da última troca (e da confirmação, para estabelecimento). **Opcional** para usuária: só existe se ela cadastrar em Minha conta (issue #154). **Obrigatório** para estabelecimento, confirmado por código (issue #181); o pedido de código fica em `users/{uid}/private/emailVerification` só com o resumo do código, por até 15 min | Firestore (só a API lê; as regras negam leitura e escrita pelo app, inclusive para a dona). O app recebe só a versão mascarada (`m***@g***.com`) | Enviar o link de "Esqueceu a senha?" | Até ela remover ou trocar, ou excluir a conta |
| Pedido de redefinição de senha `users/{uid}/private/passwordReset`: resumo SHA-256 do segredo do link (nunca o link), validade, data | Firestore (só a API) | Link de uso único para criar nova senha | **30 minutos** de validade; apagado ao usar o link, ao pedir outro (substitui), ao remover o e-mail ou ao excluir a conta |
| E-mail de redefinição enviado: endereço de recuperação, assunto neutro "Redefinição de senha" e o link | Provedor SMTP configurado pela equipe (`SMTP_URL`) e a caixa de e-mail dela | Entregar o link | Fora do controle do projeto depois do envio (o link expira em 30 min) |
| Alertas `alerts/{id}`: destino (ponto ou contato), coordenadas, situação, relato livre do desfecho (`outcome`), tipo de desfecho, horários. O alerta para **contato** leva também o uid e o nome de quem pediu; o alerta para **ponto** não leva nenhum dos dois (issues #108 e #149) | Firestore | Atender o pedido de ajuda e registrar o desfecho | **12 meses**; depois a rotina diária **anonimiza** (seção 2). Na hora, se ela usar "Limpar meu histórico" ou excluir a conta |
| Quem enviou cada alerta `alertSenders/{id}`: uid de quem pediu, tipo de destino, data | Firestore (só a própria pessoa e a API leem; o ponto não) | Ligar o alerta a quem pediu sem que o ponto consiga ligar dois alertas da mesma mulher (issue #149) | Apagado junto com a anonimização do alerta |
| Trajeto do alerta `alerts/{id}/locations` | Firestore | Mostrar ao ponto e aos contatos onde a pessoa está **enquanto o alerta está aberto** (até 2 h). Encerrado o alerta, só ela lê | Apagado quando ela cancela o alerta (issue #146) ou na anonimização |
| Alerta cancelado `alertCancellations/{pedido}`: uid de quem pediu, ponto avisado, horários, de onde o alerta saiu (posição e, depois, endereço), justificativa e o que a administração decidiu | Firestore (só o servidor; a administração vê pelo painel, sem saber quem pediu; pesquisadoras não veem) | Perceber um cancelamento feito sob ameaça: sem justificativa em 15 minutos, ou se ela disser que não quer justificar, o endereço aparece como atividade suspeita, com a recomendação de enviar à polícia. **O app não envia nada à polícia.** Ela é avisada antes de cancelar e na tela seguinte | Justificou: a posição é apagada na hora. Os demais: **12 meses**, pela rotina diária. Limpar o histórico ou excluir a conta apaga os justificados e tira o uid dos outros |
| Registro de envio de push `notifications`: alerta, destinatário, contagens | Firestore (só a API) | Saber se a notificação saiu | **12 meses**; a rotina diária apaga |
| Ponto de acolhimento `points/{uid}`: nome, atividade, endereço, telefone, horário, coordenadas, situação, formação | Firestore (dona e administração); depois de aprovado, a API publica só os campos do mapa, sem CNPJ | Mapa público dos pontos | Até a dona excluir o ponto |
| CNPJ, em `points/{uid}` (a coleção antiga `companies/{uid}` está fechada e guardada só para reversão) | Firestore (dona e administração) | Conferir o estabelecimento | Até a dona excluir |
| Avaliações `points/{uid}/reviews/{uid}`: nota e comentário | Firestore (autora, ponto e equipe) | Qualidade da rede | Até a autora ou a equipe excluírem |
| Histórico da formação `points/{uid}/trainings`: protocolo, versão, nota e data de cada conclusão | Firestore (só o servidor; a dona vê pelo app) | Comprovar o que foi concluído e calcular o que falta | Enquanto o ponto existir |
| Trilha da formação `points/{uid}/trainingEvents`: tipo de evento, versão, nota, data, quem fez (sem IP) | Firestore (dona e equipe) | Auditoria do selo | Enquanto o ponto existir |
| Questionário de usabilidade `usabilitySurveys`: perfil (usuária, estabelecimento ou estudante), versão do app, território, 10 notas de 1 a 5, duas respostas abertas opcionais, data. **Sem uid nem nome** | Firestore (ninguém lê pelo app; a equipe vê só totais em `GET /api/admin/metrics`) | Medir a usabilidade na fase de testes (issue #117) | Até o fim da fase de testes |
| Contadores de uso `usageDaily/{dia}_{território}`: só números (aberturas do mapa, rotas iniciadas) | Firestore (só a API) | Indicadores do MVP (issue #116) | Enquanto o projeto existir (não são dados pessoais) |
| No celular: código do disfarce, sessão do Firebase, último perfil carregado (nome e papel, para o botão de alerta aparecer logo depois do disfarce, issue #156), quantas vezes o mapa abriu e se a pessoa já respondeu o questionário de usabilidade | Armazenamento seguro do aparelho | Disfarce, login e convite do questionário | Perfil: até sair ou excluir a conta; o resto até desinstalar; **backup automático do Android desligado** |
| No celular: **alerta que ainda não saiu** (issue #75): a chave do pedido, o uid de quem pediu, a posição e a hora da tela do mapa no momento do pedido, o id do ponto e o papel dele (mais próximo, escolhido na lista ou destino do modo GPS). **Sem nome**, e só um pedido por vez (nunca um histórico de alertas) | Armazenamento seguro do aparelho (criptografado pelo Android), com chave de nome neutro | Reenviar o alerta com a **mesma** chave quando a internet voltar, também depois de o app ser fechado | Apagado assim que o alerta é entregue, quando ela cancela, ao sair da conta, ao excluir a conta ou limpar o histórico, se outra conta entrar no aparelho, ou depois de **60 min** sem conseguir enviar |
| No celular: **última lista de pontos aprovados** (issue #75): os mesmos campos públicos do mapa e a hora em que a lista chegou. Nada sobre quem usa o app | Armazenamento seguro do aparelho, com chave de nome neutro | Mostrar o mapa e o ponto mais próximo sem internet, com o aviso "Sem conexão. Lista de pontos de …" | Trocada a cada lista nova; até desinstalar |
| No celular: **pedaços do mapa** (tiles) já vistos | Cache do próprio MapLibre (OpenStreetMap) ou do Google Maps, dentro do app | Ver o mapa da região sem internet | Controlado pela biblioteca do mapa; até desinstalar ou limpar os dados do app |
| Rota a pé: origem e destino **arredondados a ~11 m** | Enviados ao OSRM da FOSSGIS (Alemanha). Na API, só na memória da função, sem dizer de quem é | Calcular a rota e não repetir pedidos iguais ao servidor público | 10 minutos na memória; nunca gravado |
| Endereço de alerta cancelado sem justificativa: posição **arredondada a ~11 m** | Enviada ao Nominatim (OpenStreetMap), sem dizer de quem é nem o motivo | Mostrar o endereço à administração | Não guardado pelo projeto no serviço; o endereço fica em `alertCancellations` |
| Logs da API (IP, rota, horário) | Vercel | Diagnóstico e segurança (Marco Civil, art. 15) | Retenção curta do plano da Vercel; o projeto não exporta logs |

Exportação da base territorial (`GET /api/admin/export`, só a equipe): pontos, comércios mapeados e pedidos de ajuda **agregados** por território, mês e célula de ~1 km, sem nomes, CPF, telefones, endereços, uids ou trajeto. Dicionário em [dados-exportacao.md](dados-exportacao.md).

Limite de requisições: contagem em memória por uid ou IP (e, em "Esqueceu a senha?", pelo login interno derivado do CPF, nunca o número), apagada quando a função da Vercel reinicia.

O banco PostgreSQL em `database/` (Neon) **ainda não recebe dados do app**; quando receber, este inventário precisa ser atualizado.

### Operadores e transferência internacional

Google (Firebase Authentication, Firestore, FCM e, se o build tiver a chave, Google Maps), Vercel (API, EUA), FOSSGIS (rotas, Alemanha), OpenStreetMap Foundation (endereço de alerta cancelado sem justificativa, Reino Unido e União Europeia) e o provedor de e-mail escolhido pela equipe para o link de redefinição de senha (variável `SMTP_URL`; por exemplo Gmail ou Brevo). O Firestore fica em São Paulo, mas autenticação, push e logs da Vercel podem ser processados fora do Brasil (LGPD, art. 33). Os termos de serviço desses provedores trazem cláusulas de proteção de dados; a revisão jurídica deve confirmar se bastam.

## 2. Retenção e anonimização (rotina diária)

Implementada em `backend/src/modules/retention` e exposta em `GET /api/cron/retention`, chamada pelo **Vercel Cron todo dia às 06:00 UTC** (03:00 em Brasília), configurado em `backend/vercel.json`. A rota só aceita o cabeçalho `Authorization: Bearer <CRON_SECRET>`; sem a variável configurada ela fica fechada (503).

A cada execução:

1. **Alertas com mais de 12 meses** são anonimizados: o trajeto (`alerts/{id}/locations`) é apagado e o documento é trocado por um resumo com só `createdMonth` (ano-mês), `toType`, `pointId` (o estabelecimento, nunca o uid de um contato), `status`, `outcomeType`, `minutesToClose` e `anonymizedAt`. Somem nomes, uids, coordenadas e o relato livre.
2. **Última localização** sem atualização há mais de 24 h é apagada.
3. **Registros de envio de push** com mais de 12 meses são apagados.
4. **Convites vencidos** são apagados.

A rotina processa até 1.000 itens por etapa e por dia (o restante sai no dia seguinte), é idempotente e responde só contagens. A consulta da etapa 2 usa um índice de grupo de coleções declarado em `mobile/firebase/firestore.indexes.json`, publicado com `npx firebase deploy --only firestore:indexes`.

Os números agregados (alertas por mês, por ponto e por desfecho, tempo até encerrar) continuam disponíveis para as métricas da pesquisa.

## 3. Bases legais

| Tratamento | Base legal (LGPD) |
|---|---|
| Conta, perfil, contatos e pedido de ajuda | Consentimento (art. 7º, I), registrado com versão e data do termo (`consentVersion`, `consentAt`); e proteção da vida e da incolumidade física (art. 7º, VII, e art. 11, II, "e") no envio do alerta |
| Localização durante o alerta | Proteção da vida (art. 7º, VII); a localização só é lida com o app aberto, nunca em segundo plano |
| Dados públicos dos pontos de acolhimento | Consentimento da dona do estabelecimento ao se cadastrar (art. 7º, I) |
| Logs da API | Cumprimento de obrigação legal (art. 7º, II; Marco Civil, art. 15) e legítimo interesse em segurança (art. 7º, IX) |
| Números agregados e anonimizados para a pesquisa | Dado anonimizado não é dado pessoal (art. 12); estudo por órgão de pesquisa (art. 7º, IV) |

Dados sobre violência contra a mulher podem revelar informações sensíveis (art. 5º, II). Por isso o projeto coleta o mínimo, mantém as regras do Firestore fechadas por padrão e anonimiza após 12 meses.

## 4. Direitos das titulares e como exercer

| Direito (art. 18) | Como exercer hoje |
|---|---|
| Confirmação e acesso | No app: Minha conta mostra os alertas e os contatos (pedem o código do disfarce de novo antes de abrir, issue #147). Cópia completa: canal abaixo. |
| Correção | Ponto pendente: a dona edita no app. Nome do perfil e ponto aprovado: canal abaixo (as regras já permitem trocar o nome; falta a tela). |
| Eliminação | **No app: Minha conta → Excluir conta.** Pelo servidor (`POST /api/me?action=delete-account`): anonimiza na hora os alertas que ela enviou (com trajeto e `alertSenders`), apaga contatos de confiança, convites, aparelhos, última localização, e-mail de recuperação e link de redefinição pendente (issue #154), pedido de pesquisadora, perfil e, por último, o login. Se cair no meio, ela entra de novo e repete. Veja o que ainda fica abaixo. |
| Anonimização | **No app: Minha conta → Limpar meu histórico** (`POST /api/me?action=clear-history`): os alertas que ela enviou viram, na hora, o mesmo resumo da rotina de 12 meses, e a última localização é apagada. |
| Revogação do consentimento | Excluir a conta. |
| Informação sobre compartilhamento | Este documento (operadores, seção 1). |
| Portabilidade, anonimização, oposição | Canal abaixo. |

**Canal:** abrir uma issue no repositório **sem dados pessoais** pedindo contato, ou falar com a coordenação do projeto (PIBIC Jr). Prazo de resposta: até 15 dias (art. 19, II).

**O que ainda fica depois de excluir a conta (issue #147):** o registro de contato de confiança que ela aceitou na lista **de outra pessoa** (`users/{outra}/contacts/{uid}`, com o nome que ela deu ao aceitar) e os alertas que **outras pessoas** enviaram para ela como contato (somem na anonimização de 12 meses ou quando quem enviou limpa o histórico); avaliações que ela fez (sem nome, só nota e comentário); e, para estabelecimentos, o ponto e o CNPJ, que a dona exclui no app. Pedidos de eliminação desses itens: canal acima.

## 5. Plano de resposta a incidentes

Incidente é qualquer acesso, perda, alteração ou vazamento de dado pessoal sem autorização (por exemplo: chave da conta de serviço publicada, regra do Firestore aberta por engano, celular da equipe com acesso ao console perdido).

**Quem coordena:** a pessoa responsável pela conta dona do repositório e do Firebase (`pibicjrlu2026-byte`), com a orientadora do projeto.

### Etapa 1: Conter (imediato)

- Revogar o acesso exposto: rotacionar a chave (veja [`operacao.md`](operacao.md#segredos-e-rotação)), remover a pessoa do projeto Firebase/Vercel/GitHub, encerrar sessões.
- Se a falha é uma regra do Firestore, publicar a versão anterior das regras (`git checkout <commit> -- mobile/firebase/firestore.rules` e `npx firebase deploy --only firestore:rules`).
- Se for preciso, tirar a API do ar removendo `FIREBASE_SERVICE_ACCOUNT` da Vercel (as rotas privadas passam a responder 503).
- Preservar evidências: não apagar logs, anotar horários.

### Etapa 2: Avaliar (até 24 h)

- Quais dados (seção 1), de quantas pessoas, desde quando, se houve acesso de fato.
- Risco às titulares: dados de alerta e localização de mulheres em situação de violência têm **risco alto** por padrão; considerar também menores de idade (seção 6).

### Etapa 3: Comunicar a ANPD e as titulares (art. 48)

- Se o incidente puder causar risco ou dano relevante, comunicar a **ANPD** e as **titulares afetadas** em prazo razoável. A Resolução CD/ANPD nº 15/2024 fixa **3 dias úteis** a partir do conhecimento do incidente. Formulário no site da ANPD (gov.br/anpd).
- A comunicação deve conter (art. 48, §1º): natureza dos dados afetados; titulares envolvidas; medidas técnicas de segurança usadas; riscos; motivo da demora, se houver; medidas tomadas para reverter ou reduzir os danos.
- Para as titulares: mensagem clara e curta, pelo meio mais seguro (lembrando que o celular pode estar com o agressor: evitar detalhes que revelem o uso do app).
- Avisar também a coordenação do PIBIC Jr e a FAPEAL.

### Etapa 4: Registrar

Todo incidente é registrado, mesmo os que não forem comunicados à ANPD (Resolução CD/ANPD nº 15/2024, art. 10: guardar por pelo menos 5 anos). O registro fica em local privado da coordenação, **nunca em issue pública**.

#### Modelo de registro

```text
Incidente nº: AAAA-NN
Detectado em (data/hora) / por quem:
Início provável:
Descrição do que aconteceu:
Dados afetados (seção 1 do docs/lgpd.md):
Número estimado de titulares / há menores de idade?:
Risco às titulares (baixo / médio / alto) e por quê:
Contenção (o que foi feito e quando):
Comunicado à ANPD? (sim/não, data, protocolo / motivo de não comunicar):
Comunicado às titulares? (sim/não, data, meio):
Causa raiz:
Medidas para não repetir (issues/PRs):
Encerrado em / responsável:
```

## 6. Menores de idade

- **Equipe:** as estudantes do PIBIC Jr são, em sua maioria, adolescentes. Elas **não devem ter acesso a dados pessoais de produção** (console do Firebase, conta de serviço, logs da Vercel). Testes usam o emulador do Firestore e contas de teste com CPFs fictícios. O trabalho de campo coleta só dados de estabelecimentos (nome, endereço, telefone comercial). Fotos e nomes das estudantes em divulgação dependem de autorização das responsáveis legais (ECA, art. 17; LGPD, art. 14).
- **Usuárias adolescentes:** o app não pede idade, e uma adolescente em situação de violência pode usá-lo. O tratamento de dados de adolescentes deve seguir o melhor interesse (LGPD, art. 14, *caput*). Medidas já adotadas: coleta mínima, sem localização em segundo plano, sem publicidade nem rastreamento, disfarce de calculadora e anonimização em 12 meses. **Pendência para a revisão jurídica:** definir se o cadastro deve pedir faixa etária e como orientar adolescentes (por exemplo, Conselho Tutelar, Disque 100 e Ligue 180 na tela de ajuda, além do 190 que já aparece), sem criar barreira para quem precisa de socorro.

## 7. Manutenção deste documento

Atualizar a cada nova coleção, campo, provedor ou mudança de prazo. O checklist do PR (`.github/pull_request_template.md`) lembra disso.
