import { DEFAULT_GRACE_DAYS, type ProtocolDraft, type TrainingModule } from "../protocol.js";
import { PROTOCOL_V1 } from "./protocolo-v1.js";

/** Módulos da v1 que seguem iguais na v2 (o texto publicado não muda). */
function fromV1(id: string): TrainingModule {
  const module = PROTOCOL_V1.modules.find((m) => m.id === id);
  if (!module) throw new Error(`Módulo ${id} não existe na v1`);
  return module;
}

/**
 * Conteúdo da versão 2 da formação básica, alinhado ao Manual do Funcionário
 * (§3 a §7, issue #110): aviso de aproximação, conferência do código de
 * segurança, sinal de ajuda, variar a frase e o gesto, avisar a segurança e
 * não deixá-la sozinha. Os módulos novos vêm na ordem do atendimento.
 * ATENÇÃO: os trechos novos também precisam da validação das especialistas
 * do projeto antes do uso real (ver reviewNote, que vai para o app).
 * Não inclui telefones nem endereços locais além de 190 e 180, de propósito.
 */
export const PROTOCOL_V2: ProtocolDraft = {
  graceDays: DEFAULT_GRACE_DAYS,
  reviewNote: "Conteúdo em revisão: precisa ser validado pelas especialistas do projeto antes do uso real.",
  modules: [
    {
      id: "aproximacao",
      title: "Aviso e código de segurança",
      summary: "O celular vibra quando ela se aproxima; confira o código antes de abordar.",
      content: [
        "Quando uma mulher pede ajuda pelo app perto do seu ponto, o celular do estabelecimento vibra, sem som, e mostra a distância dela.",
        "Mantenha o celular no silencioso durante o expediente: um toque alto pode alertar quem está seguindo a mulher.",
        "Cada ponto tem um código de segurança que muda a cada 30 minutos. Ele aparece no seu alerta e na tela do celular dela.",
        "Antes de levar alguém para dentro, confira com discrição se o código dela é o mesmo do seu. É assim que você confirma que ela veio pelo Ponto Helô.",
        "Você não precisa saber o nome dela, e o app não mostra o nome para o ponto.",
      ],
      questions: [
        {
          id: "vibrou",
          prompt: "O celular do estabelecimento vibrou com um pedido de ajuda. O que fazer primeiro?",
          options: ["Anunciar em voz alta que uma mulher está chegando", "Ficar atento à entrada e acompanhar a distância no app, com discrição", "Ignorar até ela pedir ajuda no balcão"],
          answer: 1,
        },
        {
          id: "codigo",
          prompt: "Para que serve o código de segurança?",
          options: ["Confirmar que a mulher veio pelo Ponto Helô", "Abrir o caixa do estabelecimento", "Registrar a mulher na polícia"],
          answer: 0,
        },
        {
          id: "nome",
          prompt: "Você precisa saber o nome da mulher para atender?",
          options: ["Sim, sempre pergunte o nome completo", "Não: basta conferir o código de segurança", "Sim, e anote o documento dela"],
          answer: 1,
        },
      ],
    },
    {
      id: "abordagem",
      title: "Sinal de ajuda e abordagem discreta",
      summary: "Reconhecer o sinal de ajuda e variar a frase e o gesto ao abordar.",
      content: [
        "O sinal internacional de ajuda é feito com uma das mãos: palma aberta virada para você, polegar dobrado para dentro e os outros dedos se fechando sobre ele.",
        "Se uma mulher fizer esse sinal, mesmo sem dizer nada, trate como um pedido de ajuda e siga o protocolo.",
        "Aborde com naturalidade, como faria com qualquer cliente. Não grite, não aponte e não chame atenção para ela.",
        "Varie a frase e o gesto: use perguntas comuns do seu comércio, como \"Posso te ajudar a achar alguma coisa?\" ou \"Quer ver no estoque?\". Se a abordagem for sempre igual, quem segue a mulher pode aprender a reconhecê-la.",
      ],
      questions: [
        {
          id: "sinal",
          prompt: "Uma cliente mostra a palma da mão, dobra o polegar e fecha os dedos sobre ele. O que isso significa?",
          options: ["Que ela quer pagar com cartão", "Um pedido de ajuda: siga o protocolo com discrição", "Que ela está cumprimentando alguém"],
          answer: 1,
        },
        {
          id: "variar",
          prompt: "Por que variar a frase e o gesto na abordagem?",
          options: ["Para o agressor não aprender a reconhecer a abordagem", "Para treinar a memória da equipe", "Não precisa variar: a frase deve ser sempre a mesma"],
          answer: 0,
        },
        {
          id: "discreta",
          prompt: "Qual é uma boa forma de abordar?",
          options: ["Chamar a mulher pelo nome em voz alta", "\"Posso te ajudar a achar alguma coisa?\", como com qualquer cliente", "Perguntar na frente de todos se ela está sendo agredida"],
          answer: 1,
        },
      ],
    },
    fromV1("acolher"),
    {
      id: "seguranca",
      title: "Segurança imediata",
      summary: "Local reservado, avisar a segurança, não deixá-la sozinha e oferecer 190 ou 180.",
      content: [
        "Leve a mulher para um local reservado dentro do estabelecimento, longe da vista de quem passa.",
        "Nunca a exponha: não chame a atenção de clientes nem comente o caso em voz alta.",
        "Se o estabelecimento tiver segurança ou câmeras, avise com discrição quem cuida delas para ficar de olho na entrada.",
        "Não a deixe sozinha: combine com alguém da equipe para ficar com ela até a ajuda chegar ou até ela decidir ir embora.",
        "Ofereça ligar para o 190 (Polícia Militar) ou para o 180 (Central de Atendimento à Mulher). A decisão é dela; em perigo imediato, ligue 190.",
      ],
      questions: [
        {
          id: "local",
          prompt: "Onde a mulher deve aguardar?",
          options: ["Na porta, para ver quando a ajuda chegar", "Em um local reservado dentro do estabelecimento", "No balcão, junto com os clientes"],
          answer: 1,
        },
        {
          id: "perigo",
          prompt: "O agressor está do lado de fora ameaçando entrar. O que fazer?",
          options: ["Ligar 190", "Esperar ele ir embora", "Pedir para ela sair pelos fundos sozinha"],
          answer: 0,
        },
        {
          id: "vigilancia",
          prompt: "O estabelecimento tem segurança e câmeras. O que fazer?",
          options: ["Nada, isso não muda o atendimento", "Avisar com discrição quem cuida da segurança para ficar de olho na entrada", "Mostrar as imagens das câmeras para a mulher escolher o agressor"],
          answer: 1,
        },
        {
          id: "sozinha",
          prompt: "Você precisa voltar ao caixa. O que fazer com a mulher no local reservado?",
          options: ["Deixá-la sozinha, ela sabe se cuidar", "Pedir para outra pessoa da equipe ficar com ela", "Pedir que ela espere do lado de fora"],
          answer: 1,
        },
        {
          id: "ligar",
          prompt: "Sem perigo imediato, a mulher quer orientação. O que oferecer?",
          options: ["Ligar para o 180, se ela quiser", "Ligar para o agressor para conversar", "Nada, ela deve resolver sozinha"],
          answer: 0,
        },
      ],
    },
    fromV1("rede"),
    fromV1("sigilo"),
    fromV1("nao-fazer"),
  ],
};

/** Conteúdo vigente da formação: o que o script de publicação manda para o servidor. */
export const LATEST_PROTOCOL = PROTOCOL_V2;
