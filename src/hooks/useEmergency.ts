import React from "react";
import { useState, useRef, useEffect } from 'react';
import { ProvisionalDB } from '../../services/db';
import { PartnerCompany, AuthUser } from '../../types';

export const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // radius in metres
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; 
};

export const useEmergencyTrigger = (partners: PartnerCompany[] = [], user: AuthUser | null = null) => {
    const [isAlertMode, setIsAlertMode] = useState(false);
    const [nearbyPartner, setNearbyPartner] = useState<PartnerCompany | null>(null);
    const watchIdRef = useRef<number | null>(null);
    const alertedCompaniesRef = useRef<Set<string>>(new Set());
    
    // Discreet hold state
    const holdTimerRef = useRef<NodeJS.Timeout | null>(null);
    const [isHolding, setIsHolding] = useState(false);

    useEffect(() => {
        return () => {
            if (holdTimerRef.current) {
                clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
            }
        };
    }, []);

    const handleEmergencyClick = () => {
        const isConfirmed = window.confirm(
            "Você tem certeza que deseja ligar para a emergência (190)? Use esta função apenas em caso de perigo real."
        );
        if (isConfirmed) {
            window.location.href = 'tel:190';
        }
    };

    const triggerDiscreetAlert = async () => {
        try {
            if ('geolocation' in navigator) {
                navigator.geolocation.getCurrentPosition(
                    async (position) => {
                        try {
                            const { latitude, longitude } = position.coords;

                            // Encontrar parceiro mais proximo
                            let nearestPartner: PartnerCompany | null = null;
                            let minDistance = Infinity;

                            partners.forEach(partner => {
                                const distance = calculateDistance(latitude, longitude, partner.lat, partner.lng);
                                if (distance < minDistance) {
                                    minDistance = distance;
                                    nearestPartner = partner;
                                }
                            });

                            if (nearestPartner) {
                                alertedCompaniesRef.current.add(nearestPartner.id.toString());
                                await ProvisionalDB.createCompanyAlert(
                                    nearestPartner.id.toString(), 
                                    `Atenção: Um alerta SILENCIOSO foi emitido por uma vítima próxima. Direcione-se com cuidado à porta. Esteja preparado.`
                                );
                            }

                            // Envio de alerta para o contato de confiança via WhatsApp
                            if (user?.trustedContactPhone) {
                                let cleanPhone = user.trustedContactPhone.replace(/\D/g, '');
                                if (cleanPhone) {
                                    if (!cleanPhone.startsWith('55')) {
                                        cleanPhone = `55${cleanPhone}`;
                                    }
                                    const rawMessage = `🚨 Alerta Ponto Helô: Estou em uma situação de risco. Acompanhe minha localização atual: https://maps.google.com/?q=${latitude},${longitude}`;
                                    const encodedMessage = encodeURIComponent(rawMessage);
                                    window.location.href = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
                                }
                            }
                        } catch (callbackError) {
                            console.error("Erro durante o processamento do alerta discreto com coordenadas:", callbackError);
                        }
                    },
                    (error) => {
                        console.warn("Falha ao obter geolocalização no alerta discreto:", error);
                        // Caso a permissão seja negada ou haja timeout, envia socorro sem coordenadas
                        try {
                            if (user?.trustedContactPhone) {
                                let cleanPhone = user.trustedContactPhone.replace(/\D/g, '');
                                if (cleanPhone) {
                                    if (!cleanPhone.startsWith('55')) {
                                        cleanPhone = `55${cleanPhone}`;
                                    }
                                    const rawMessage = `🚨 Alerta Ponto Helô: Estou em uma situação de risco e preciso de auxílio imediato.`;
                                    const encodedMessage = encodeURIComponent(rawMessage);
                                    window.location.href = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
                                }
                            }
                        } catch (fallbackError) {
                            console.error("Erro ao redirecionar WhatsApp sem geolocalização:", fallbackError);
                        }
                    },
                    { enableHighAccuracy: true }
                );
            }
        } catch (error) {
            console.error("Erro inesperado na chamada de geolocalização do alerta discreto:", error);
        }
    };

    const handlePointerDown = (e: React.PointerEvent) => {
        setIsHolding(true);
        holdTimerRef.current = setTimeout(() => {
            triggerDiscreetAlert();
            setIsHolding(false);
            holdTimerRef.current = null;
        }, 3000);
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
            setIsHolding(false);
            handleEmergencyClick();
        }
    };

    const handlePointerCancel = () => {
        if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
            setIsHolding(false);
        }
    };

    const toggleAlertMode = () => {
        setIsAlertMode(!isAlertMode);
    };

    useEffect(() => {
        if (isAlertMode) {
            if ('geolocation' in navigator) {
                alertedCompaniesRef.current.clear(); // Reset when re-activated
                watchIdRef.current = navigator.geolocation.watchPosition(
                    (position) => {
                        const { latitude, longitude } = position.coords;
                        
                        let closest: PartnerCompany | null = null;
                        let minDistance = Infinity;

                        partners.forEach(partner => {
                            const distance = calculateDistance(latitude, longitude, partner.lat, partner.lng);
                            if (distance < minDistance) {
                                minDistance = distance;
                                closest = partner;
                            }
                            if (distance <= 150) { // Raio de 150 metros
                                if (!alertedCompaniesRef.current.has(partner.id.toString())) {
                                    alertedCompaniesRef.current.add(partner.id.toString());
                                    ProvisionalDB.createCompanyAlert(partner.id.toString(), "Atenção: Há uma vítima precisando de ajuda se aproximando do seu estabelecimento.");
                                }
                            }
                        });

                        if (closest && minDistance <= 150) {
                            setNearbyPartner(closest);
                        } else {
                            setNearbyPartner(null);
                        }
                    },
                    (error) => {
                        console.warn("Watch position error:", error);
                    },
                    { enableHighAccuracy: true, maximumAge: 0 }
                );
            }
        } else {
            if (watchIdRef.current !== null && 'geolocation' in navigator) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
            setNearbyPartner(null);
        }

        return () => {
            if (watchIdRef.current !== null && 'geolocation' in navigator) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [isAlertMode, partners]);

    return {
        isAlertMode,
        nearbyPartner,
        isHolding,
        handlePointerDown,
        handlePointerUp,
        handlePointerCancel,
        toggleAlertMode,
        handleEmergencyClick
    };
};
