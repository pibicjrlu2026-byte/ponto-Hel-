import React, { useState, useEffect } from 'react';
import { SirenIcon, CalculatorIcon } from './icons';
import { PartnerCompany, AuthUser } from '../types';
import { useEmergencyTrigger } from '../src/hooks/useEmergency';
import { ProvisionalDB } from '../services/db';

interface EmergencyButtonCardProps {
    partners?: PartnerCompany[];
    user?: AuthUser | null;
    onActivateDisguise?: () => void;
}

const EmergencyButtonCard: React.FC<EmergencyButtonCardProps> = ({ partners = [], user = null, onActivateDisguise }) => {
    const {
        isAlertMode,
        nearbyPartner,
        handlePointerDown,
        handlePointerUp,
        handlePointerCancel,
        toggleAlertMode
    } = useEmergencyTrigger(partners, user);

    const [safeWord, setSafeWord] = useState<string | null>(null);
    const [isLoadingSafeWord, setIsLoadingSafeWord] = useState(false);

    useEffect(() => {
        let isCancelled = false;
        if (isAlertMode && nearbyPartner) {
            setIsLoadingSafeWord(true);
            ProvisionalDB.getPartnerSafeWord(nearbyPartner.id)
                .then((code) => {
                    if (!isCancelled) {
                        setSafeWord(code);
                        setIsLoadingSafeWord(false);
                    }
                })
                .catch((err) => {
                    console.error("Erro ao buscar palavra de segurança do parceiro:", err);
                    if (!isCancelled) {
                        setSafeWord(null);
                        setIsLoadingSafeWord(false);
                    }
                });
        } else {
            setSafeWord(null);
            setIsLoadingSafeWord(false);
        }

        return () => {
            isCancelled = true;
        };
    }, [isAlertMode, nearbyPartner?.id]);

    return (
        <div className="rounded-3xl text-card-foreground shadow-xl shadow-destructive/10 bg-white/90 dark:bg-card/90 backdrop-blur-md">
            <div className="flex flex-col space-y-1.5 p-6 pb-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-semibold leading-none tracking-tight font-headline text-destructive flex items-center gap-2">
                        <SirenIcon /> Botão de Emergência
                    </h3>
                    {onActivateDisguise && (
                        <button
                            type="button"
                            onClick={onActivateDisguise}
                            title="Ocultar tela com a Calculadora (Modo Disfarce)"
                            aria-label="Ativar Modo Disfarce"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-foreground transition-all shadow-sm active:scale-95 border border-border/40"
                        >
                            <CalculatorIcon className="h-4 w-4 text-primary" />
                            <span>Disfarce</span>
                        </button>
                    )}
                </div>
                <p className="text-sm text-destructive/80 dark:text-destructive/90 mt-2">
                    Dê um toque curto para ligar (190). Pressione e segure por 3 segundos para pedir socorro discretamente.
                </p>
            </div>
            <div className="p-6 pt-0 space-y-4">
                <button 
                    onPointerDown={handlePointerDown}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerCancel}
                    onPointerLeave={handlePointerCancel}
                    className="relative inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-destructive/30 disabled:pointer-events-none disabled:opacity-50 bg-gradient-to-r from-red-500 to-rose-600 text-white hover:opacity-90 rounded-3xl px-8 w-full h-24 text-2xl shadow-lg shadow-red-500/30 animate-pulse hover:animate-none select-none" 
                    type="button"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' }}
                >
                    <SirenIcon className="mr-4 h-10 w-10 pointer-events-none" />
                    SOCORRO
                </button>

                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-2xl border">
                    <div className="space-y-1">
                        <p className="text-sm font-semibold">Modo Alerta Silencioso</p>
                        <p className="text-xs text-muted-foreground leading-tight">Ao ativar, os parceiros próximos serão notificados silenciosamente caso você se aproxime.</p>
                    </div>
                    <button
                        type="button"
                        onClick={toggleAlertMode}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${isAlertMode ? 'bg-destructive' : 'bg-input'}`}
                    >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isAlertMode ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                </div>

                {/* Botões Rápidos de Discagem de Emergência */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                    <a
                        href="tel:190"
                        className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-destructive/10 hover:bg-destructive/20 border border-destructive/20 text-destructive transition-all active:scale-95 group text-center"
                        title="Ligar para a Polícia Militar (190)"
                    >
                        <span className="text-base font-bold font-mono">190</span>
                        <span className="text-[10px] font-semibold text-muted-foreground group-hover:text-destructive">Polícia</span>
                    </a>
                    <a
                        href="tel:180"
                        className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-primary/10 hover:bg-primary/20 border border-primary/20 text-primary transition-all active:scale-95 group text-center"
                        title="Central de Atendimento à Mulher (180)"
                    >
                        <span className="text-base font-bold font-mono">180</span>
                        <span className="text-[10px] font-semibold text-muted-foreground group-hover:text-primary">Central Mulher</span>
                    </a>
                    <a
                        href="tel:192"
                        className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-600 dark:text-amber-400 transition-all active:scale-95 group text-center"
                        title="Serviço de Atendimento Móvel de Urgência (192)"
                    >
                        <span className="text-base font-bold font-mono">192</span>
                        <span className="text-[10px] font-semibold text-muted-foreground group-hover:text-amber-600">SAMU</span>
                    </a>
                </div>

                {isAlertMode && nearbyPartner && (
                    <div className="mt-4 p-4 bg-muted/50 border border-border rounded-xl text-center shadow-inner animate-in fade-in slide-in-from-bottom-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Apoio Próximo Encontrado</p>
                        <p className="text-sm font-bold mt-1 text-foreground">{nearbyPartner.name}</p>
                        <p className="text-xs text-muted-foreground mt-2 mb-1">Se precisar de ajuda no local, utilize este código para identificação segura:</p>
                        <p className="text-xl font-bold font-mono tracking-widest text-primary bg-background py-2 px-4 rounded-md border inline-block mt-1">
                            {isLoadingSafeWord ? "Carregando código..." : (safeWord || "CÓDIGO INDISPONÍVEL")}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EmergencyButtonCard;
