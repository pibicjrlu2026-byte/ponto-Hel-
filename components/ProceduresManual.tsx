
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui';
import { ShieldAlertIcon, HandIcon, PhoneIcon, InfoIcon, AlertTriangleIcon, UserCheckIcon } from './icons';

const ProceduresManual: React.FC = () => {
    return (
        <div className="flex-1 space-y-6 p-4 md:p-8 pt-6 max-w-4xl mx-auto">
            <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold tracking-tight font-headline text-primary">Manual de Procedimentos</h1>
                <p className="text-muted-foreground">Atendimento a Mulheres em Situação de Risco ou Pedido de Socorro Disfarçado</p>
            </div>

            <Card className="border-primary/20 bg-primary/5">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <ShieldAlertIcon className="h-5 w-5 text-primary" />
                        Objetivo
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-sm leading-relaxed">
                        Estabelecer orientações formais para que colaboradores saibam identificar sinais de risco, interpretar códigos de pedido de ajuda e agir com discrição, segurança e responsabilidade, garantindo a proteção da vítima e o acionamento das autoridades competentes.
                    </p>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <InfoIcon className="h-5 w-5 text-blue-500" />
                            Princípios Gerais
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2 text-sm list-disc pl-4">
                            <li>A prioridade é a integridade física e emocional da vítima.</li>
                            <li>Toda ação deve ser discreta, empática e livre de julgamentos.</li>
                            <li>O colaborador não deve se colocar em risco nem usar força física.</li>
                            <li>A intervenção deve buscar tempo e segurança até a chegada da autoridade policial.</li>
                            <li>Sigilo e discrição são fundamentais em todas as etapas.</li>
                        </ul>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <HandIcon className="h-5 w-5 text-orange-500" />
                            Sinais e Códigos de Alerta
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">As formas de comunicação de risco podem variar. É dever do colaborador manter atenção constante e estar preparado para interpretar sinais verbais e não verbais.</p>
                        <div>
                            <p className="font-semibold text-sm mb-1">Sinais verbais (códigos orais):</p>
                            <div className="bg-muted p-3 rounded-md italic text-sm border-l-4 border-primary">
                                "A Klara Castanho trabalha aqui?"
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">Significa que ela está sinalizando estar sendo assediada ou perseguida.</p>
                        </div>
                        <div>
                            <p className="font-semibold text-sm mb-1">Sinais não verbais (gestos):</p>
                            <p className="text-sm">• Sinal de mão com o polegar dobrado e quatro dedos sobre ele (sinal internacional de pedido de socorro).</p>
                        </div>
                        <p className="text-xs italic text-muted-foreground">A equipe deve manter atenção a comportamentos hesitantes, olhar de desespero, tentativas de se afastar de alguém ou pedidos de auxílio em tom baixo.</p>
                    </CardContent>
                </Card>
            </div>

            <Card className="border-red-200">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-red-600">
                        <AlertTriangleIcon className="h-5 w-5" />
                        Procedimentos Imediatos
                    </CardTitle>
                    <CardDescription>Quando o código for identificado (verbal ou não verbal), o colaborador deve seguir rigorosamente os seguintes passos:</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="space-y-3">
                        <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">Resposta e Ação</h3>
                        <ul className="space-y-2 text-sm list-none">
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">1-</span>
                                <span>Primeira resposta (imediata e discreta)</span>
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">2-</span>
                                <span>Manter a calma e confirmar a leitura do código.</span>
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">3-</span>
                                <span>Responder de forma natural, sem demonstrar alarme.
                                    <br/><span className="italic text-muted-foreground">Exemplo: “Claro, só um instante que vou verificar isso para você.” ou algo do tipo.</span>
                                </span>
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">4-</span>
                                <span>Evitar expor a vítima ou o suspeito.</span>
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">5-</span>
                                <span>Agir como se fosse um atendimento comum, sem alertar a outra parte.</span>
                            </li>
                        </ul>
                    </div>

                    <div className="space-y-3 pt-4 border-t">
                        <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">6- Acionamento das autoridades</h3>
                        <p className="text-sm">Solicitar a Polícia Militar (190) através do botão de emergência, informando:</p>
                        <ul className="space-y-1 text-sm list-disc pl-4">
                            <li>Que há uma possível situação de risco envolvendo uma mulher.</li>
                            <li>Local exato do estabelecimento.</li>
                            <li>Descrição física da vítima e do possível agressor.</li>
                            <li>Situação atual (ainda no local, ameaçando, tentando sair etc.).</li>
                        </ul>
                        <p className="text-xs font-medium text-red-500">O colaborador que fizer a ligação deve permanecer em contato até a chegada da viatura.</p>
                    </div>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Estratégias para manter as partes no local</CardTitle>
                        <CardDescription>Garantir tempo e segurança, evitando que o suspeito ou a vítima saiam do estabelecimento.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs font-semibold mb-3 uppercase tracking-wider text-muted-foreground">Táticas recomendadas (sem confronto físico):</p>
                        <ul className="space-y-3 text-sm">
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">•</span>
                                <span>Informar que há um pequeno problema no sistema, pagamento, nota fiscal ou reserva.</span>
                            </li>
                            <li className="flex gap-2 italic text-muted-foreground bg-muted p-2 rounded">
                                “Senhora, houve uma inconsistência no pagamento. Poderia aguardar um instante enquanto verificamos?”
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">•</span>
                                <span>“Chamarei ela (Klara), só um momento.”</span>
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold text-primary">•</span>
                                <span>Criar distração controlada: iniciar conversa neutra, oferecer água, etc.</span>
                            </li>
                        </ul>
                        <p className="text-xs mt-4 italic text-muted-foreground">O objetivo é reter o tempo, manter a vítima sob observação e permitir a chegada das autoridades, sem gerar desconfiança.</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <UserCheckIcon className="h-5 w-5 text-green-600" />
                            Isolamento da vítima (quando possível e seguro)
                        </CardTitle>
                        <CardDescription>Se houver oportunidade:</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-3 text-sm">
                            <li>Conduzir a mulher para uma área reservada, mas próxima da equipe, dizendo:</li>
                            <li className="italic text-muted-foreground bg-muted p-2 rounded">“Vamos até ali resolver isso com mais calma.”</li>
                            <li>Garantir que ela não fique sozinha.</li>
                            <li>Evitar contato físico direto, exceto se houver consentimento explícito.</li>
                            <li>Certificar-se de que o agressor não perceba o isolamento como acusação.</li>
                        </ul>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default ProceduresManual;
