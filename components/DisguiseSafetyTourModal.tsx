import React, { useState, useEffect } from 'react';
import { 
    CalculatorIcon, 
    ShieldCheckIcon, 
    KeyIcon, 
    SirenIcon, 
    XIcon, 
    CheckCircleIcon 
} from './icons';

interface DisguiseSafetyTourModalProps {
    isOpen: boolean;
    onClose: () => void;
    onTestDisguise: () => void;
}

export const DisguiseSafetyTourModal: React.FC<DisguiseSafetyTourModalProps> = ({
    isOpen,
    onClose,
    onTestDisguise
}) => {
    const [step, setStep] = useState<number>(1);
    const [escPressCount, setEscPressCount] = useState<number>(0);
    const [escTestSuccess, setEscTestSuccess] = useState<boolean>(false);
    
    // Interactive mini-calculator state for Step 2
    const [interactivePin, setInteractivePin] = useState<string>('');
    const [interactiveUnlockSuccess, setInteractiveUnlockSuccess] = useState<boolean>(false);
    const [interactiveError, setInteractiveError] = useState<string | null>(null);

    // Track Escape key presses interactively when on Step 1
    useEffect(() => {
        if (!isOpen || step !== 1) return;

        let lastEscTime = 0;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                const now = Date.now();
                if (now - lastEscTime < 800) {
                    setEscPressCount(2);
                    setEscTestSuccess(true);
                    if (navigator.vibrate) navigator.vibrate([50, 50]);
                } else {
                    setEscPressCount(1);
                    setEscTestSuccess(false);
                }
                lastEscTime = now;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, step]);

    if (!isOpen) return null;

    const handleDismiss = (dontShowAgain: boolean = true) => {
        if (dontShowAgain) {
            localStorage.setItem('hasSeenDisguiseTour', 'true');
        }
        onClose();
    };

    const handleMiniPadDigit = (digit: string) => {
        if (interactiveUnlockSuccess) return;
        setInteractiveError(null);
        if (interactivePin.length < 8) {
            setInteractivePin(prev => prev + digit);
        }
    };

    const handleMiniPadClear = () => {
        setInteractivePin('');
        setInteractiveError(null);
        setInteractiveUnlockSuccess(false);
    };

    const handleMiniPadEquals = () => {
        const savedCode = localStorage.getItem('custom_disguise_code') || '0000';
        if (interactivePin === savedCode || interactivePin === '0000') {
            setInteractiveUnlockSuccess(true);
            setInteractiveError(null);
            if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
        } else {
            setInteractiveError(`Código incorreto. Tente "0000" ou seu código cadastrado.`);
        }
    };

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
            <div 
                className="bg-card text-card-foreground border border-border rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
                role="dialog"
                aria-modal="true"
                aria-labelledby="tour-modal-title"
            >
                {/* Header */}
                <div className="flex items-center justify-between p-6 pb-4 border-b border-border/60 bg-muted/30">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
                            <ShieldCheckIcon className="h-6 w-6" />
                        </div>
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                Protocolo de Proteção e Segurança
                            </span>
                            <h2 id="tour-modal-title" className="text-lg font-bold font-headline leading-tight">
                                Guia do Modo Disfarce
                            </h2>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleDismiss(true)}
                        className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                        aria-label="Fechar guia"
                    >
                        <XIcon className="h-5 w-5" />
                    </button>
                </div>

                {/* Progress Indicators */}
                <div className="flex items-center justify-between px-6 pt-4 gap-2">
                    {[1, 2, 3].map((s) => (
                        <button
                            key={s}
                            type="button"
                            onClick={() => setStep(s)}
                            className={`flex-1 h-2 rounded-full transition-all ${
                                step === s 
                                    ? 'bg-primary' 
                                    : step > s 
                                        ? 'bg-primary/50' 
                                        : 'bg-muted'
                            }`}
                            aria-label={`Ir para etapa ${s}`}
                        />
                    ))}
                </div>

                {/* Body Content */}
                <div className="p-6 overflow-y-auto space-y-6">
                    {/* ETAPA 1: O Atalho de Pânico Escape */}
                    {step === 1 && (
                        <div className="space-y-4">
                            <div className="flex items-start gap-3 bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 rounded-2xl p-4 text-amber-900 dark:text-amber-200">
                                <div className="text-xl">⚡</div>
                                <div>
                                    <h3 className="text-sm font-bold">Atalho de Pânico Instantâneo: ESC duplo</h3>
                                    <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-1 leading-relaxed">
                                        Em situações de emergência ou quando alguém se aproximar inesperadamente, pressione a tecla <strong className="font-semibold underline">ESC duas vezes rapidamente</strong> no seu teclado para ocultar instantaneamente o Ponto Helô sob uma tela de calculadora.
                                    </p>
                                </div>
                            </div>

                            {/* Área Interativa de Teste do Teclado */}
                            <div className="border border-border/80 rounded-2xl p-5 bg-muted/20 text-center space-y-3">
                                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Área Interativa de Treino
                                </p>
                                
                                <div className="flex items-center justify-center gap-3">
                                    <kbd className={`px-4 py-2 rounded-xl border text-sm font-mono font-bold shadow-sm transition-all ${
                                        escPressCount >= 1 
                                            ? 'bg-primary text-primary-foreground border-primary scale-105' 
                                            : 'bg-background border-border text-foreground'
                                    }`}>
                                        ESC
                                    </kbd>
                                    <span className="text-muted-foreground font-bold">+</span>
                                    <kbd className={`px-4 py-2 rounded-xl border text-sm font-mono font-bold shadow-sm transition-all ${
                                        escPressCount >= 2 
                                            ? 'bg-primary text-primary-foreground border-primary scale-105' 
                                            : 'bg-background border-border text-foreground'
                                    }`}>
                                        ESC
                                    </kbd>
                                </div>

                                {escTestSuccess ? (
                                    <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 p-2 rounded-xl">
                                        <CheckCircleIcon className="h-4 w-4" />
                                        <span>Excelente! Duplo ESC reconhecido com sucesso.</span>
                                    </div>
                                ) : (
                                    <p className="text-xs text-muted-foreground">
                                        Pressione a tecla <strong>ESC</strong> duas vezes no teclado agora para testar, ou clique no botão abaixo.
                                    </p>
                                )}

                                {!escTestSuccess && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEscPressCount(2);
                                            setEscTestSuccess(true);
                                        }}
                                        className="text-xs text-primary font-medium hover:underline inline-block mt-1"
                                    >
                                        Simular pressionar duplo ESC
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-3 text-xs text-muted-foreground bg-muted/40 p-3 rounded-xl">
                                <CalculatorIcon className="h-4 w-4 shrink-0 text-primary" />
                                <span>No celular ou tablet, utilize o botão com o ícone de calculadora presente na barra superior ou na tela inicial.</span>
                            </div>
                        </div>
                    )}

                    {/* ETAPA 2: O Desbloqueio Secreto (Trapdoor) */}
                    {step === 2 && (
                        <div className="space-y-4">
                            <div className="flex items-start gap-3 bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/30 rounded-2xl p-4 text-blue-900 dark:text-blue-200">
                                <div className="text-xl">🧮</div>
                                <div>
                                    <h3 className="text-sm font-bold">Desbloqueio Secreto (Trapdoor)</h3>
                                    <p className="text-xs text-blue-800/90 dark:text-blue-300/90 mt-1 leading-relaxed">
                                        A tela de disfarce é uma calculadora 100% funcional. Para sair do disfarce e retornar ao aplicativo, basta <strong>digitar o seu código secreto e apertar o botão de igual (=)</strong>.
                                    </p>
                                </div>
                            </div>

                            {/* Mini Teclado Interativo de Treinamento */}
                            <div className="border border-border/80 rounded-2xl p-4 bg-zinc-950 text-white space-y-3">
                                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                                        Simulação de Desbloqueio
                                    </span>
                                    <span className="text-[10px] font-mono text-zinc-400">
                                        Padrão: <strong className="text-white">0000</strong>
                                    </span>
                                </div>

                                {/* Visor simulado */}
                                <div className="bg-zinc-900 rounded-xl p-3 text-right font-mono text-2xl tracking-widest text-emerald-400 min-h-[50px] flex items-center justify-end overflow-hidden">
                                    {interactivePin || '0'}
                                </div>

                                {interactiveUnlockSuccess && (
                                    <div className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 p-2 rounded-xl text-center text-xs font-semibold animate-pulse">
                                        ✓ Senha aceita! O Ponto Helô seria restaurado agora.
                                    </div>
                                )}

                                {interactiveError && (
                                    <div className="bg-red-500/20 border border-red-500/40 text-red-300 p-2 rounded-xl text-center text-xs font-semibold">
                                        {interactiveError}
                                    </div>
                                )}

                                {/* Teclado numérico reduzido para prática */}
                                <div className="grid grid-cols-3 gap-2 pt-1 max-w-[240px] mx-auto">
                                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
                                        <button
                                            key={n}
                                            type="button"
                                            onClick={() => handleMiniPadDigit(n)}
                                            className="h-10 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-semibold text-lg transition-transform"
                                        >
                                            {n}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={handleMiniPadClear}
                                        className="h-10 rounded-xl bg-zinc-700 hover:bg-zinc-600 active:scale-95 text-zinc-200 font-medium text-xs transition-transform"
                                    >
                                        Limpar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMiniPadDigit('0')}
                                        className="h-10 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-semibold text-lg transition-transform"
                                    >
                                        0
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleMiniPadEquals}
                                        className="h-10 rounded-xl bg-[#ff9f0a] hover:bg-[#ffb038] active:scale-95 text-white font-bold text-lg transition-transform"
                                    >
                                        =
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ETAPA 3: Definir Novo Código & Socorro Disfarçado */}
                    {step === 3 && (
                        <div className="space-y-4">
                            <div className="border border-border rounded-2xl p-4 bg-muted/30 space-y-3">
                                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                                    <KeyIcon className="h-4 w-4 text-primary" />
                                    <span>Como Definir seu Próprio Código Secreto</span>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                    Você pode definir uma senha de sua preferência (como 4 ou mais dígitos) de duas formas:
                                </p>
                                <ul className="text-xs text-muted-foreground space-y-2 list-disc pl-4">
                                    <li>
                                        <strong>Botão [PIN]:</strong> Toque em <code className="bg-muted px-1.5 py-0.5 rounded text-foreground font-mono">[PIN]</code> no canto superior esquerdo da calculadora, digite os números desejados e aperte <code className="bg-muted px-1.5 py-0.5 rounded text-foreground font-mono">=</code>.
                                    </li>
                                    <li>
                                        <strong>Segurar o botão =:</strong> Digite os números na calculadora e <strong>segure o botão = por 2 segundos</strong> para gravá-los automaticamente.
                                    </li>
                                </ul>
                            </div>

                            <div className="border border-destructive/20 bg-destructive/5 rounded-2xl p-4 space-y-2">
                                <div className="flex items-center gap-2 text-sm font-bold text-destructive">
                                    <SirenIcon className="h-4 w-4" />
                                    <span>Botão de Socorro Disfarçado (No Topo da Calculadora)</span>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                    Mesmo com o disfarce ativo, você nunca fica desprotegida:
                                </p>
                                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                                    <div className="bg-background/80 p-2.5 rounded-xl border border-border/50">
                                        <p className="font-semibold text-foreground">Toque no Painel Solar:</p>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">Inicia ligação de emergência para o 190.</p>
                                    </div>
                                    <div className="bg-background/80 p-2.5 rounded-xl border border-border/50">
                                        <p className="font-semibold text-foreground">Segure por 3 segundos:</p>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">Dispara alerta silencioso com sua localização atual.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Controls */}
                <div className="p-6 pt-4 border-t border-border/60 bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-xs text-muted-foreground order-2 sm:order-1">
                        Etapa <strong>{step}</strong> de 3
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto order-1 sm:order-2">
                        {step > 1 && (
                            <button
                                type="button"
                                onClick={() => setStep(step - 1)}
                                className="px-4 py-2 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-accent text-foreground transition-colors flex-1 sm:flex-none"
                            >
                                Voltar
                            </button>
                        )}

                        {step < 3 ? (
                            <button
                                type="button"
                                onClick={() => setStep(step + 1)}
                                className="px-5 py-2 text-xs font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-sm flex-1 sm:flex-none"
                            >
                                Próximo Passo
                            </button>
                        ) : (
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleDismiss(true);
                                        onTestDisguise();
                                    }}
                                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 transition-all flex items-center gap-1.5 shadow-sm"
                                >
                                    <CalculatorIcon className="h-3.5 w-3.5" />
                                    <span>Testar na Calculadora</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDismiss(true)}
                                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-sm"
                                >
                                    Concluir
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DisguiseSafetyTourModal;
