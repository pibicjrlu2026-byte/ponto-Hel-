import React, { useState, useEffect, useRef } from 'react';
import { SirenIcon, KeyIcon } from './icons';
import { PartnerCompany, AuthUser } from '../types';
import { useEmergencyTrigger } from '../src/hooks/useEmergency';

export interface CalculatorDisguiseProps {
    onUnlockAttempt: (code: string) => void;
    onSaveCode?: (code: string) => Promise<boolean> | boolean;
    partners?: PartnerCompany[];
    currentUser?: AuthUser | null;
}

export const CalculatorDisguise: React.FC<CalculatorDisguiseProps> = ({ 
    onUnlockAttempt, 
    onSaveCode,
    partners = [],
    currentUser = null 
}) => {
    // Estados da calculadora
    const [displayValue, setDisplayValue] = useState<string>('0');
    const [previousValue, setPreviousValue] = useState<string | null>(null);
    const [operator, setOperator] = useState<string | null>(null);
    const [waitingForNewValue, setWaitingForNewValue] = useState<boolean>(false);

    // Estados para definição do código de desbloqueio
    const [isSettingCode, setIsSettingCode] = useState<boolean>(false);
    const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

    const displayRef = useRef<HTMLDivElement>(null);
    const equalsHoldTimerRef = useRef<NodeJS.Timeout | null>(null);
    const isEqualsHoldingRef = useRef<boolean>(false);

    // Hook real de emergência (190 e Alerta Silencioso)
    const {
        isHolding: isEmergencyHolding,
        handlePointerDown: handleEmergencyPointerDown,
        handlePointerUp: handleEmergencyPointerUp,
        handlePointerCancel: handleEmergencyPointerCancel,
        handleEmergencyClick
    } = useEmergencyTrigger(partners, currentUser);

    // Auto-scroll do display para acompanhar números longos
    useEffect(() => {
        if (displayRef.current) {
            displayRef.current.scrollLeft = displayRef.current.scrollWidth;
        }
    }, [displayValue]);

    // Limpa feedbacks temporários
    useEffect(() => {
        if (statusFeedback) {
            const timer = setTimeout(() => setStatusFeedback(null), 2200);
            return () => clearTimeout(timer);
        }
    }, [statusFeedback]);

    // Funções matemáticas reais
    const add = (a: number, b: number): number => a + b;
    const subtract = (a: number, b: number): number => a - b;
    const multiply = (a: number, b: number): number => a * b;
    const divide = (a: number, b: number): number => (b === 0 ? NaN : a / b);

    const parseNumber = (val: string): number => {
        return parseFloat(val.replace(',', '.'));
    };

    const formatResult = (num: number): string => {
        if (isNaN(num) || !isFinite(num)) {
            return 'Erro';
        }
        const cleanNumber = parseFloat(num.toFixed(10));
        return cleanNumber.toString().replace('.', ',');
    };

    const calculate = (prev: string, current: string, op: string): string => {
        const a = parseNumber(prev);
        const b = parseNumber(current);
        if (isNaN(a) || isNaN(b)) return '0';

        let result: number;
        switch (op) {
            case '+':
                result = add(a, b);
                break;
            case '-':
            case '−':
                result = subtract(a, b);
                break;
            case '×':
            case '*':
                result = multiply(a, b);
                break;
            case '÷':
            case '/':
                result = divide(a, b);
                break;
            default:
                return current;
        }

        return formatResult(result);
    };

    // Salva o código digitado
    const saveNewCode = async (codeToSave: string) => {
        const cleanCode = codeToSave.replace(',', '.').trim();
        if (cleanCode.length < 3 || cleanCode === '0') {
            setStatusFeedback('MÍNIMO 3 DÍGITOS');
            return;
        }

        try {
            localStorage.setItem('custom_disguise_code', cleanCode);
            if (onSaveCode) {
                await onSaveCode(cleanCode);
            }
            if (navigator.vibrate) {
                navigator.vibrate([80, 50, 80]);
            }
            setStatusFeedback('CÓDIGO SALVO COM SUCESSO!');
            setIsSettingCode(false);
            setDisplayValue('0');
            setWaitingForNewValue(true);
        } catch {
            setStatusFeedback('ERRO AO SALVAR CÓDIGO');
        }
    };

    // Entrada de dígitos
    const handleNumberInput = (digit: string) => {
        if (waitingForNewValue) {
            if (digit === '.' || digit === ',') {
                setDisplayValue('0,');
            } else {
                setDisplayValue(digit);
            }
            setWaitingForNewValue(false);
            return;
        }

        if (digit === '.' || digit === ',') {
            if (displayValue.includes(',') || displayValue.includes('.')) return;
            setDisplayValue(displayValue + ',');
            return;
        }

        if (displayValue === '0') {
            if (digit === '0') {
                setDisplayValue('00');
            } else {
                setDisplayValue(digit);
            }
        } else if (displayValue === '00' && digit === '0') {
            setDisplayValue('000');
        } else if (displayValue === '000' && digit === '0') {
            setDisplayValue('0000');
        } else {
            if (displayValue.length < 14) {
                setDisplayValue(displayValue + digit);
            }
        }
    };

    // Operadores
    const handleOperatorInput = (nextOp: string) => {
        if (isSettingCode) return; // No modo de definição de código, operadores matemáticos ficam suspensos

        if (operator && !waitingForNewValue && previousValue !== null) {
            const calculated = calculate(previousValue, displayValue, operator);
            setDisplayValue(calculated);
            setPreviousValue(calculated);
        } else {
            setPreviousValue(displayValue);
        }
        setOperator(nextOp);
        setWaitingForNewValue(true);
    };

    // O GATILHO (TRAPDOOR): Botão de igual (=)
    const handleEqual = () => {
        // Se estiver no modo de definir código com os números:
        if (isSettingCode) {
            saveNewCode(displayValue);
            return;
        }

        // 1. Interceptação de segurança: tenta desbloquear
        onUnlockAttempt(displayValue);

        // 2. Continua fluxo matemático normal se houver operador
        if (operator && previousValue !== null) {
            const result = calculate(previousValue, displayValue, operator);
            setDisplayValue(result);
            setPreviousValue(null);
            setOperator(null);
            setWaitingForNewValue(true);
        } else {
            setWaitingForNewValue(true);
        }
    };

    // Suporte para salvar código segurando o botão '=' por 2 segundos
    const handleEqualsPointerDown = () => {
        isEqualsHoldingRef.current = false;
        if (displayValue !== '0' && displayValue.length >= 3) {
            equalsHoldTimerRef.current = setTimeout(() => {
                isEqualsHoldingRef.current = true;
                saveNewCode(displayValue);
            }, 1800);
        }
    };

    const handleEqualsPointerUp = () => {
        if (equalsHoldTimerRef.current) {
            clearTimeout(equalsHoldTimerRef.current);
            equalsHoldTimerRef.current = null;
        }
        if (!isEqualsHoldingRef.current) {
            handleEqual();
        }
        isEqualsHoldingRef.current = false;
    };

    const handleEqualsPointerCancel = () => {
        if (equalsHoldTimerRef.current) {
            clearTimeout(equalsHoldTimerRef.current);
            equalsHoldTimerRef.current = null;
        }
        isEqualsHoldingRef.current = false;
    };

    // Limpar display
    const handleClear = () => {
        if (isSettingCode) {
            setIsSettingCode(false);
            setStatusFeedback('DEFINIÇÃO CANCELADA');
        }
        setDisplayValue('0');
        setPreviousValue(null);
        setOperator(null);
        setWaitingForNewValue(false);
    };

    // Inverter sinal (±)
    const handleToggleSign = () => {
        if (displayValue === '0' || displayValue === 'Erro') return;
        if (displayValue.startsWith('-')) {
            setDisplayValue(displayValue.substring(1));
        } else {
            setDisplayValue('-' + displayValue);
        }
    };

    // Porcentagem (%)
    const handlePercentage = () => {
        if (isSettingCode) return;
        const val = parseNumber(displayValue);
        if (isNaN(val)) return;
        const res = val / 100;
        setDisplayValue(formatResult(res));
        setWaitingForNewValue(true);
    };

    // Atalhos do teclado físico
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key >= '0' && e.key <= '9') {
                handleNumberInput(e.key);
            } else if (e.key === '.' || e.key === ',') {
                handleNumberInput(',');
            } else if (e.key === '+') {
                handleOperatorInput('+');
            } else if (e.key === '-') {
                handleOperatorInput('-');
            } else if (e.key === '*') {
                handleOperatorInput('×');
            } else if (e.key === '/') {
                e.preventDefault();
                handleOperatorInput('÷');
            } else if (e.key === 'Enter' || e.key === '=') {
                e.preventDefault();
                handleEqual();
            } else if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
                handleClear();
            } else if (e.key === 'Backspace') {
                if (displayValue.length > 1 && displayValue !== 'Erro') {
                    setDisplayValue(displayValue.slice(0, -1));
                } else {
                    setDisplayValue('0');
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [displayValue, operator, previousValue, waitingForNewValue, isSettingCode]);

    const getFontSize = () => {
        if (displayValue.length > 11) return 'text-4xl sm:text-5xl';
        if (displayValue.length > 7) return 'text-5xl sm:text-6xl';
        return 'text-6xl sm:text-7xl md:text-8xl';
    };

    const isClearAll = displayValue === '0' && !previousValue;

    return (
        <div 
            className="h-screen w-screen fixed inset-0 z-[9999] bg-black text-white flex flex-col justify-between overflow-hidden select-none font-sans"
            style={{ touchAction: 'manipulation' }}
        >
            {/* TOPO DISFARÇADO: Barra Superior com Ícones Principais Disfarçados */}
            <div className="w-full max-w-md mx-auto px-5 pt-3 pb-1 flex items-center justify-between z-10">
                {/* Esquerda: Modelo e Botão Disfarçado de Definir Código */}
                <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] tracking-widest text-zinc-500 font-bold uppercase">
                        HELO FX-991
                    </span>
                    <button
                        type="button"
                        onClick={() => {
                            const next = !isSettingCode;
                            setIsSettingCode(next);
                            if (next) {
                                setDisplayValue('0');
                                setWaitingForNewValue(true);
                                setStatusFeedback('DIGITE O NOVO CÓDIGO E APERTE =');
                            } else {
                                setStatusFeedback(null);
                            }
                        }}
                        title="Definir código secreto utilizando os números (ou segure = por 2s)"
                        aria-label="Definir código"
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium transition-colors border ${
                            isSettingCode 
                                ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 ring-1 ring-amber-500/30' 
                                : 'text-zinc-600 hover:text-zinc-400 border-transparent hover:border-zinc-800'
                        }`}
                    >
                        <KeyIcon className="h-3 w-3" />
                        <span>{isSettingCode ? 'SET PIN...' : '[PIN]'}</span>
                    </button>
                </div>

                {/* Centro: Painel Solar Realista que atua como BOTÃO DE SOCORRO DISFARÇADO */}
                <div 
                    onPointerDown={handleEmergencyPointerDown}
                    onPointerUp={handleEmergencyPointerUp}
                    onPointerCancel={handleEmergencyPointerCancel}
                    onPointerLeave={handleEmergencyPointerCancel}
                    onClick={handleEmergencyClick}
                    title="Toque rápido para 190. Pressione e segure por 3s para Socorro Silencioso."
                    className={`h-5 w-24 rounded border flex items-center justify-between px-1 shadow-inner cursor-pointer transition-all ${
                        isEmergencyHolding 
                            ? 'bg-red-950 border-red-500 ring-2 ring-red-500/50 scale-95 animate-pulse' 
                            : 'bg-gradient-to-b from-[#241a12] to-[#120d09] border-zinc-800 hover:border-zinc-700'
                    }`}
                >
                    <div className="h-3.5 w-4 bg-[#322319] border-r border-[#19110a] rounded-sm opacity-80" />
                    <div className="h-3.5 w-4 bg-[#322319] border-r border-[#19110a] rounded-sm opacity-80" />
                    <div className="h-3.5 w-4 bg-[#322319] border-r border-[#19110a] rounded-sm opacity-80" />
                    <div className="h-3.5 w-4 bg-[#322319] rounded-sm opacity-80" />
                </div>

                {/* Direita: Ícone de Socorro Disfarçado e Indicador de Modo */}
                <div className="flex items-center gap-2">
                    {/* Botão de Socorro adicional discreto no topo */}
                    <button
                        type="button"
                        onPointerDown={handleEmergencyPointerDown}
                        onPointerUp={handleEmergencyPointerUp}
                        onPointerCancel={handleEmergencyPointerCancel}
                        onPointerLeave={handleEmergencyPointerCancel}
                        onClick={handleEmergencyClick}
                        title="Emergência / Socorro (Discreto)"
                        aria-label="Emergência Discreta"
                        className={`p-1 rounded text-zinc-600 hover:text-red-400 active:scale-95 transition-all ${
                            isEmergencyHolding ? 'text-red-500 animate-spin' : ''
                        }`}
                    >
                        <SirenIcon className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono text-[10px] text-zinc-600 font-bold">
                        {isSettingCode ? 'SET' : 'DEG'}
                    </span>
                </div>
            </div>

            {/* Display: cerca de 30% da altura da tela */}
            <div className="h-[28vh] min-h-[135px] max-h-[290px] w-full max-w-md mx-auto px-6 pb-2 flex flex-col justify-end items-end overflow-hidden">
                {/* Linha de status / Feedback contextual */}
                {statusFeedback ? (
                    <div className="text-amber-400 text-xs sm:text-sm font-mono tracking-wider font-semibold mb-1 truncate animate-pulse">
                        {statusFeedback}
                    </div>
                ) : isSettingCode ? (
                    <div className="text-amber-400 text-xs sm:text-sm font-mono tracking-wider font-semibold mb-1 animate-pulse">
                        DIGITE O CÓDIGO E APERTE =
                    </div>
                ) : previousValue && operator ? (
                    <div className="text-zinc-500 text-sm sm:text-base font-mono mb-1 tracking-wider">
                        {previousValue} {operator}
                    </div>
                ) : null}

                <div 
                    ref={displayRef}
                    className={`w-full text-right font-light tracking-tight text-white whitespace-nowrap overflow-x-auto no-scrollbar ${getFontSize()}`}
                    title={displayValue}
                >
                    {displayValue}
                </div>
            </div>

            {/* Teclado: Grid 4x5 ocupando o restante da tela */}
            <div className="flex-1 w-full max-w-md mx-auto px-4 pb-8 sm:pb-10 flex flex-col justify-end">
                <div className="grid grid-cols-4 grid-rows-5 gap-3 sm:gap-4 h-full max-h-[580px]">
                    {/* Linha 1 */}
                    <button
                        type="button"
                        onClick={handleClear}
                        className="rounded-full bg-[#a5a5a5] hover:bg-[#b8b8b8] active:bg-[#d1d1d1] text-black text-xl sm:text-2xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        {isSettingCode ? 'ESC' : (isClearAll ? 'AC' : 'C')}
                    </button>
                    <button
                        type="button"
                        onClick={handleToggleSign}
                        className="rounded-full bg-[#a5a5a5] hover:bg-[#b8b8b8] active:bg-[#d1d1d1] text-black text-xl sm:text-2xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        ±
                    </button>
                    <button
                        type="button"
                        onClick={handlePercentage}
                        className="rounded-full bg-[#a5a5a5] hover:bg-[#b8b8b8] active:bg-[#d1d1d1] text-black text-xl sm:text-2xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        %
                    </button>
                    <button
                        type="button"
                        onClick={() => handleOperatorInput('÷')}
                        className={`rounded-full text-2xl sm:text-3xl font-semibold active:scale-95 transition-transform flex items-center justify-center shadow-sm ${
                            operator === '÷' && waitingForNewValue
                                ? 'bg-white text-[#ff9f0a]'
                                : 'bg-[#ff9f0a] hover:bg-[#ffb038] active:bg-[#e08900] text-white'
                        }`}
                    >
                        ÷
                    </button>

                    {/* Linha 2 */}
                    <button
                        type="button"
                        onClick={() => handleNumberInput('7')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        7
                    </button>
                    <button
                        type="button"
                        onClick={() => handleNumberInput('8')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        8
                    </button>
                    <button
                        type="button"
                        onClick={() => handleNumberInput('9')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        9
                    </button>
                    <button
                        type="button"
                        onClick={() => handleOperatorInput('×')}
                        className={`rounded-full text-2xl sm:text-3xl font-semibold active:scale-95 transition-transform flex items-center justify-center shadow-sm ${
                            operator === '×' && waitingForNewValue
                                ? 'bg-white text-[#ff9f0a]'
                                : 'bg-[#ff9f0a] hover:bg-[#ffb038] active:bg-[#e08900] text-white'
                        }`}
                    >
                        ×
                    </button>

                    {/* Linha 3 */}
                    <button
                        type="button"
                        onClick={() => handleNumberInput('4')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        4
                    </button>
                    <button
                        type="button"
                        onClick={() => handleNumberInput('5')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        5
                    </button>
                    <button
                        type="button"
                        onClick={() => handleNumberInput('6')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        6
                    </button>
                    <button
                        type="button"
                        onClick={() => handleOperatorInput('-')}
                        className={`rounded-full text-2xl sm:text-3xl font-semibold active:scale-95 transition-transform flex items-center justify-center shadow-sm ${
                            operator === '-' && waitingForNewValue
                                ? 'bg-white text-[#ff9f0a]'
                                : 'bg-[#ff9f0a] hover:bg-[#ffb038] active:bg-[#e08900] text-white'
                        }`}
                    >
                        −
                    </button>

                    {/* Linha 4 */}
                    <button
                        type="button"
                        onClick={() => handleNumberInput('1')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        1
                    </button>
                    <button
                        type="button"
                        onClick={() => handleNumberInput('2')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        2
                    </button>
                    <button
                        type="button"
                        onClick={() => handleNumberInput('3')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        3
                    </button>
                    <button
                        type="button"
                        onClick={() => handleOperatorInput('+')}
                        className={`rounded-full text-2xl sm:text-3xl font-semibold active:scale-95 transition-transform flex items-center justify-center shadow-sm ${
                            operator === '+' && waitingForNewValue
                                ? 'bg-white text-[#ff9f0a]'
                                : 'bg-[#ff9f0a] hover:bg-[#ffb038] active:bg-[#e08900] text-white'
                        }`}
                    >
                        +
                    </button>

                    {/* Linha 5: Botão 0 ocupa duas colunas */}
                    <button
                        type="button"
                        onClick={() => handleNumberInput('0')}
                        className="col-span-2 rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-start pl-7 sm:pl-9 shadow-sm"
                    >
                        0
                    </button>
                    <button
                        type="button"
                        onClick={() => handleNumberInput(',')}
                        className="rounded-full bg-[#333333] hover:bg-[#3d3d3d] active:bg-[#525252] text-white text-2xl sm:text-3xl font-medium active:scale-95 transition-transform flex items-center justify-center shadow-sm"
                    >
                        ,
                    </button>
                    <button
                        type="button"
                        onPointerDown={handleEqualsPointerDown}
                        onPointerUp={handleEqualsPointerUp}
                        onPointerCancel={handleEqualsPointerCancel}
                        className={`rounded-full text-white text-2xl sm:text-3xl font-semibold active:scale-95 transition-transform flex items-center justify-center shadow-sm select-none ${
                            isSettingCode 
                                ? 'bg-amber-600 hover:bg-amber-500 active:bg-amber-700' 
                                : 'bg-[#ff9f0a] hover:bg-[#ffb038] active:bg-[#e08900]'
                        }`}
                        title={isSettingCode ? 'Confirmar e Salvar Código' : 'Calcular / Desbloquear (segure 2s para definir como novo PIN)'}
                    >
                        =
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CalculatorDisguise;
