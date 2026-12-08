import { DEFAULT_GRACE_DAYS, type ProtocolDraft } from "../protocol.js";

/**
 * Rascunho da versão 1 da formação básica dos pontos de apoio.
 * ATENÇÃO: texto provisório. Precisa ser validado pelas especialistas do
 * projeto antes de uso real (ver reviewNote, que também vai para o app).
 * Não inclui telefones nem endereços locais de propósito.
 */
export const PROTOCOL_V1: ProtocolDraft = {
  graceDays: DEFAULT_GRACE_DAYS,
  reviewNote: "Conteúdo provisório: precisa ser validado pelas especialistas do projeto antes do uso real.",
  modules: [
    {
      id: "acolher",
      title: "Acolher sem julgar",
      summary: "Escutar, acreditar e não pressionar.",
      content: [
        "Quando uma mulher pede ajuda, o primeiro passo é escutar com calma e acreditar no que ela diz.",
        "Não peça detalhes da violência. Ela conta o que quiser, no tempo dela.",
        "Nunca culpe a mulher pelo que aconteceu, nem pergunte o que ela fez para provocar.",
        "Frases simples ajudam: \"Você está segura aqui\" e \"Como posso ajudar agora?\".",
      ],
      questions: [
        {
          id: "detalhes",
          prompt: "Uma mulher chega pedindo ajuda. O que fazer?",
          options: ["Pedir que ela conte tudo o que aconteceu", "Escutar o que ela quiser contar, sem pressionar", "Perguntar o que ela fez para o agressor reagir assim"],
          answer: 1,
        },
        {
          id: "culpa",
          prompt: "Qual frase é adequada para acolher?",
          options: ["\"Por que você não saiu dessa relação antes?\"", "\"Você está segura aqui. Como posso ajudar agora?\"", "\"Tem certeza de que foi tão grave assim?\""],
          answer: 1,
        },
      ],
    },
    {
      id: "seguranca",
      title: "Segurança imediata",
      summary: "Local reservado, sem expor a mulher, e 190 em perigo imediato.",
      content: [
        "Leve a mulher para um local reservado dentro do estabelecimento, longe da vista de quem passa.",
        "Nunca a exponha: não chame a atenção de clientes nem comente o caso em voz alta.",
        "Se houver perigo imediato, ligue 190 (Polícia Militar).",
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
      ],
    },
    {
      id: "rede",
      title: "Rede de apoio",
      summary: "Para onde encaminhar: 180, 190 e os serviços especializados.",
      content: [
        "Ligue 180: Central de Atendimento à Mulher. Funciona 24 horas, é gratuita e sigilosa. Orienta e encaminha.",
        "Ligue 190 quando houver perigo imediato.",
        "Delegacia Especializada de Atendimento à Mulher (DEAM): registra a ocorrência e pede medidas protetivas.",
        "Centro de Referência (CRAM ou CREAS): atendimento psicológico, social e jurídico.",
        "Defensoria Pública: orientação jurídica gratuita.",
        "Referência: Lei Maria da Penha (Lei 11.340/2006). Não é papel do ponto explicar a lei, só indicar a rede.",
      ],
      questions: [
        {
          id: "ligue180",
          prompt: "O que é o Ligue 180?",
          options: ["Um serviço pago de advocacia", "A Central de Atendimento à Mulher, 24 h, gratuita e sigilosa", "O número dos bombeiros"],
          answer: 1,
        },
        {
          id: "medida",
          prompt: "Onde a mulher pode registrar a ocorrência e pedir medida protetiva?",
          options: ["Na Delegacia Especializada de Atendimento à Mulher", "No próprio estabelecimento", "Em qualquer comércio do bairro"],
          answer: 0,
        },
        {
          id: "juridico",
          prompt: "Quem oferece orientação jurídica gratuita?",
          options: ["A Defensoria Pública", "O dono do estabelecimento", "Ninguém, é sempre pago"],
          answer: 0,
        },
      ],
    },
    {
      id: "sigilo",
      title: "Sigilo e privacidade",
      summary: "Não fotografar, não divulgar, não anotar além do necessário (LGPD).",
      content: [
        "Não fotografe nem filme a mulher, e não publique nada sobre o caso.",
        "Não comente o atendimento com outras pessoas.",
        "Não anote dados dela além do estritamente necessário para chamar ajuda.",
        "O Ponto Helô não pede que o ponto guarde nenhum dado da mulher atendida.",
      ],
      questions: [
        {
          id: "foto",
          prompt: "Um funcionário quer fotografar a mulher \"para registro\". Isso está certo?",
          options: ["Sim, ajuda a polícia", "Não. Não se fotografa nem se divulga nada", "Sim, se ela não perceber"],
          answer: 1,
        },
        {
          id: "dados",
          prompt: "Quais dados da mulher o ponto precisa guardar?",
          options: ["Nome, telefone e endereço", "Nenhum: o app não pede que o ponto guarde dados", "Uma cópia do documento dela"],
          answer: 1,
        },
      ],
    },
    {
      id: "nao-fazer",
      title: "O que não fazer",
      summary: "Não confrontar, não mediar, não prometer, não deixar sozinha.",
      content: [
        "Não confronte o agressor. Isso coloca a mulher, você e outras pessoas em risco.",
        "Não tente mediar o conflito nem reconciliar o casal.",
        "Não prometa o que não pode cumprir, como \"ele nunca mais vai te achar\".",
        "Se ela pedir companhia, não a deixe sozinha até a ajuda chegar.",
      ],
      questions: [
        {
          id: "confronto",
          prompt: "O agressor entra no estabelecimento. O que NÃO fazer?",
          options: ["Ligar 190", "Manter a mulher no local reservado", "Ir tirar satisfação com ele"],
          answer: 2,
        },
        {
          id: "companhia",
          prompt: "A mulher pede para alguém ficar com ela. O que fazer?",
          options: ["Ficar com ela até a ajuda chegar", "Dizer que está ocupado e voltar depois", "Pedir que ela espere na rua"],
          answer: 0,
        },
      ],
    },
  ],
};
