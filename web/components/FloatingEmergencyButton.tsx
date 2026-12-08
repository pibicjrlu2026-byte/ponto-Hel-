import React from 'react';
import { SirenIcon } from './icons';
import { PartnerCompany, AuthUser } from '../types';
import { useEmergencyTrigger } from '../src/hooks/useEmergency';

interface FloatingEmergencyButtonProps {
    partners?: PartnerCompany[];
    user?: AuthUser | null;
}

const FloatingEmergencyButton: React.FC<FloatingEmergencyButtonProps> = ({ partners = [], user = null }) => {
    const {
        isHolding,
        handlePointerDown,
        handlePointerUp,
        handlePointerCancel
    } = useEmergencyTrigger(partners, user);

    return (
        <button
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onPointerLeave={handlePointerCancel}
            className={`fixed bottom-4 left-4 z-[999] rounded-full h-16 w-16 shadow-2xl shadow-destructive/40 flex items-center justify-center transition-all focus:outline-none bg-gradient-to-tr from-red-600 to-rose-500 text-white ${isHolding ? 'scale-90 shadow-none bg-destructive' : 'hover:scale-105 active:scale-95 animate-pulse'}`}
            title="Botão de Emergência (Toque para 190, Segure 3s para Silencioso)"
            style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' }}
        >
            <SirenIcon className={`h-8 w-8 pointer-events-none ${isHolding ? 'animate-spin' : ''}`} />
        </button>
    );
};

export default FloatingEmergencyButton;
