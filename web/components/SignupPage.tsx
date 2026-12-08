
import React, { useState, useEffect, useRef } from 'react';
import { Map, TileLayer, Marker, divIcon } from 'leaflet';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Tabs, TabsList, TabsTrigger } from './ui';
import { UserIcon, BuildingIcon, Loader2Icon, GoogleIcon, CheckCircleIcon } from './icons';

import { ProvisionalDB } from '../services/db';
import { AuthUser } from '../types';

interface SignupPageProps {
    onSignupSuccess: (type: 'user' | 'company', createdUser?: AuthUser) => void;
    onBackToLogin: () => void;
    onPageChange: (page: any) => void;
    onGuestLogin?: () => void;
}

const LocationPicker: React.FC<{
    initialLat: number;
    initialLng: number;
    onChange: (lat: number, lng: number) => void;
}> = ({ initialLat, initialLng, onChange }) => {
    const mapRef = useRef<Map | null>(null);
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const markerRef = useRef<Marker | null>(null);

    useEffect(() => {
        if (mapContainerRef.current && !mapRef.current) {
            mapRef.current = new Map(mapContainerRef.current).setView([initialLat, initialLng], 14);
            
            new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            }).addTo(mapRef.current);

            const icon = divIcon({
                html: `<div style="background-color: #3b82f6; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(0,0,0,0.3); border: 2px solid white;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg></div>`,
                className: '',
                iconSize: [32, 32],
                iconAnchor: [16, 16],
            });

            markerRef.current = new Marker([initialLat, initialLng], { draggable: true, icon }).addTo(mapRef.current);

            markerRef.current.on('dragend', () => {
                const pos = markerRef.current!.getLatLng();
                onChange(pos.lat, pos.lng);
            });
            
            mapRef.current.on('click', (e: any) => {
                markerRef.current!.setLatLng(e.latlng);
                onChange(e.latlng.lat, e.latlng.lng);
            });
            
            // To fix Leaflet rendering issues when container might be hidden/resizing initially
            setTimeout(() => {
                mapRef.current?.invalidateSize();
            }, 250);
        }
        return () => {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, [initialLat, initialLng, onChange]);

    return <div ref={mapContainerRef} className="w-full h-[250px] rounded-md border z-0 relative" />;
};

const SignupPage: React.FC<SignupPageProps> = ({ onSignupSuccess, onBackToLogin, onPageChange, onGuestLogin }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [isCompany, setIsCompany] = useState(false);
    
    // Novas variáveis de estado para localização
    const [locationSelected, setLocationSelected] = useState(true);
    const [mapPos, setMapPos] = useState({ lat: -9.5567, lng: -35.7885 }); // Default Maceió

    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
        companyName: '',
        cnpj: '',
        activity: '',
        phone: '',
        address: '', // Novo campo adicionado
        agreeTerms: false,
        trustedContactName: '',
        trustedContactPhone: ''
    });
    const [error, setError] = useState<string | null>(null);

    const handleGuestSignup = () => {
        setIsLoading(true);
        setTimeout(() => {
            setIsLoading(false);
            if (onGuestLogin) {
                onGuestLogin();
            } else {
                onSignupSuccess('user');
            }
        }, 1000);
    };

    const maskCNPJ = (value: string) => {
        return value
            .replace(/\D/g, '')
            .replace(/^(\d{2})(\d)/, '$1.$2')
            .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
            .replace(/\.(\d{3})(\d)/, '.$1/$2')
            .replace(/(\d{4})(\d)/, '$1-$2')
            .substring(0, 18);
    };

    const maskPhone = (value: string) => {
        return value
            .replace(/\D/g, '')
            .replace(/^(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .substring(0, 15);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;

        if (id === 'cnpj') {
            finalValue = maskCNPJ(value);
        } else if (id === 'phone') {
            finalValue = maskPhone(value);
        }

        setFormData(prev => ({
            ...prev,
            [id]: finalValue
        }));
    };

    const generateSafeWord = () => {
        const words = ['GIRASSOL', 'ORQUIDEA', 'TULIPA', 'JASMIM', 'VIOLETA', 'LAVANDA', 'CAMOMILA', 'AMETISTA', 'ESMERALDA', 'SAFIRA'];
        const randomNum = Math.floor(100 + Math.random() * 900);
        const randomWord = words[Math.floor(Math.random() * words.length)];
        return `${randomWord}${randomNum}`;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (isCompany) {
            if (!formData.companyName || !formData.cnpj || !formData.activity || !formData.phone || !formData.address) {
                setError("Todos os campos da empresa são obrigatórios.");
                return;
            }
            if (formData.cnpj.length < 18) {
                setError("CNPJ inválido.");
                return;
            }
            if (!locationSelected) {
                setError("Por favor, marque a localização da sua empresa no mapa.");
                return;
            }
        }

        if (formData.password !== formData.confirmPassword) {
            setError("As senhas não coincidem.");
            return;
        }

        if (!formData.agreeTerms) {
            setError("Você deve concordar com os termos de uso.");
            return;
        }

        setIsLoading(true);
        
        try {
            const newSafeWord = isCompany ? generateSafeWord() : '';
            
            const userData = {
                name: formData.fullName.trim(),
                userType: isCompany ? 'company' : 'user',
                trustedContactName: formData.trustedContactName.trim(),
                trustedContactPhone: formData.trustedContactPhone.trim(),
            };
            
            const companyData = isCompany ? {
                name: formData.companyName.trim() || formData.fullName.trim(),
                cnpj: formData.cnpj,
                activity: formData.activity.trim(),
                phone: formData.phone.trim(),
                lat: mapPos.lat,
                lng: mapPos.lng,
                address: formData.address.trim(),
                safeWord: newSafeWord
            } : null;

            const createdUser = await ProvisionalDB.signUp(formData.email, formData.password, userData, companyData);
            
            setIsLoading(false);
            onSignupSuccess(isCompany ? 'company' : 'user', createdUser);
        } catch (err: any) {
            setError(err.message || "Erro ao criar a conta. Tente novamente.");
            setIsLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center p-4 min-h-[calc(100vh-10rem)] py-12">
            <Card className="w-full max-w-md border-border">
                <CardHeader className="space-y-1">
                    <CardTitle className="text-2xl font-bold text-center">Criar sua conta</CardTitle>
                    <CardDescription className="text-center">
                        Junte-se ao Ponto Helô e ajude a tornar sua comunidade mais segura.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg mb-4">
                            <div className="space-y-0.5">
                                <label className="text-sm font-medium">Deseja cadastrar sua empresa?</label>
                                <p className="text-xs text-muted-foreground">Torne-se um ponto de apoio seguro.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsCompany(!isCompany)}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${isCompany ? 'bg-primary' : 'bg-input'}`}
                            >
                                <span
                                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isCompany ? 'translate-x-6' : 'translate-x-1'}`}
                                />
                            </button>
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="fullName" className="text-sm font-medium leading-none">
                                Nome Completo
                            </label>
                            <input
                                id="fullName"
                                type="text"
                                placeholder="Como quer ser chamado?"
                                value={formData.fullName}
                                onChange={handleChange}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                required
                            />
                        </div>

                        {isCompany && (
                            <div className="space-y-4 p-4 border rounded-lg bg-muted/20 animate-in fade-in slide-in-from-top-2">
                                <p className="text-xs font-bold uppercase tracking-wider text-primary">Dados da Empresa</p>
                                
                                <div className="space-y-2">
                                    <label htmlFor="companyName" className="text-sm font-medium leading-none">Nome da Empresa</label>
                                    <input
                                        id="companyName"
                                        type="text"
                                        placeholder="Nome fantasia"
                                        value={formData.companyName}
                                        onChange={handleChange}
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        required={isCompany}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label htmlFor="cnpj" className="text-sm font-medium leading-none">CNPJ</label>
                                    <input
                                        id="cnpj"
                                        type="text"
                                        placeholder="00.000.000/0000-00"
                                        value={formData.cnpj}
                                        onChange={handleChange}
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        required={isCompany}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label htmlFor="activity" className="text-sm font-medium leading-none">Ramo de Atividade</label>
                                        <input
                                            id="activity"
                                            type="text"
                                            placeholder="Ex: Farmácia"
                                            value={formData.activity}
                                            onChange={handleChange}
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            required={isCompany}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="phone" className="text-sm font-medium leading-none">Telefone Comercial</label>
                                        <input
                                            id="phone"
                                            type="text"
                                            placeholder="(00) 00000-0000"
                                            value={formData.phone}
                                            onChange={handleChange}
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            required={isCompany}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-3 pt-4 border-t mt-4">
                                    <p className="text-sm font-medium text-foreground">Localização da Empresa</p>
                                    <p className="text-xs text-muted-foreground mb-2">Clique ou arraste o marcador no mapa para definir a localização exata do seu comércio.</p>
                                    
                                    <LocationPicker 
                                        initialLat={-9.5567} 
                                        initialLng={-35.7885} 
                                        onChange={(lat, lng) => {
                                            setMapPos({lat, lng});
                                            setLocationSelected(true);
                                        }} 
                                    />
                                    
                                    {locationSelected ? (
                                        <div className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                                            <CheckCircleIcon className="w-3 h-3" /> Localização capturada
                                        </div>
                                    ) : (
                                        <div className="text-xs text-amber-600 font-medium flex items-center gap-1">
                                            Aguardando seleção no mapa...
                                        </div>
                                    )}

                                    <div className="space-y-2 pt-2">
                                        <label htmlFor="address" className="text-sm font-medium leading-none">Endereço Completo</label>
                                        <input
                                            id="address"
                                            type="text"
                                            placeholder="Ex: Rua Principal, 123 - Bairro"
                                            value={formData.address}
                                            onChange={handleChange}
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            required={isCompany}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                        
                        <div className="space-y-2">
                            <label htmlFor="email" className="text-sm font-medium leading-none">
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                autoComplete="username"
                                placeholder="exemplo@dominio.com"
                                value={formData.email}
                                onChange={handleChange}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label htmlFor="password" className="text-sm font-medium leading-none">Senha</label>
                                <input
                                    id="password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="confirmPassword" className="text-sm font-medium leading-none">Confirmar</label>
                                <input
                                    id="confirmPassword"
                                    type="password"
                                    autoComplete="new-password"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    required
                                />
                            </div>
                        </div>

                        {!isCompany && (
                            <div className="space-y-4 pt-4 border-t border-border">
                                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Opcional: Contato de Confiança</h3>
                                <p className="text-xs text-muted-foreground mt-1 mb-3">Ao acionar o modo silencioso, nós enviaremos sua localização para este contato e para o ponto de apoio seguro.</p>
                                <div className="space-y-2">
                                    <label htmlFor="trustedContactName" className="text-sm font-medium leading-none">Nome do Contato</label>
                                    <input
                                        id="trustedContactName"
                                        type="text"
                                        value={formData.trustedContactName}
                                        onChange={handleChange}
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                        placeholder="Ex: Mãe, Irmão, Amigo"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label htmlFor="trustedContactPhone" className="text-sm font-medium leading-none">Telefone (WhatsApp)</label>
                                    <input
                                        id="trustedContactPhone"
                                        type="tel"
                                        value={formData.trustedContactPhone}
                                        onChange={handleChange}
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                        placeholder="(00) 00000-0000"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex items-start space-x-2 py-2">
                            <input 
                                id="agreeTerms"
                                type="checkbox"
                                checked={formData.agreeTerms}
                                onChange={handleChange}
                                className="mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                            />
                            <label htmlFor="agreeTerms" className="text-xs text-muted-foreground leading-tight">
                                Eu concordo com os <button type="button" onClick={() => onPageChange('terms')} className="text-primary hover:underline">Termos de Serviço</button> e a <button type="button" onClick={() => onPageChange('privacy')} className="text-primary hover:underline">Política de Privacidade</button>.
                            </label>
                        </div>

                        {error && (
                            <p className="text-xs font-medium text-destructive">{error}</p>
                        )}

                        <button 
                            type="submit" 
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full"
                            disabled={isLoading}
                        >
                            {isLoading ? <Loader2Icon className="animate-spin mr-2 h-4 w-4" /> : <CheckCircleIcon className="mr-2 h-4 w-4" />}
                            {isCompany ? 'Cadastrar Empresa Parceira' : 'Criar Minha Conta'}
                        </button>
                    </form>
                    
                    {!isCompany && (
                        <>
                            <div className="relative my-4">
                                <div className="absolute inset-0 flex items-center">
                                    <span className="w-full border-t border-input" />
                                </div>
                                <div className="relative flex justify-center text-xs uppercase">
                                    <span className="bg-background px-2 text-muted-foreground">Ou cadastre-se com</span>
                                </div>
                            </div>
                            <button 
                                type="button" 
                                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 w-full gap-2"
                                onClick={handleGuestSignup}
                            >
                                <UserIcon className="h-4 w-4" />
                                Continuar como visitante
                            </button>
                        </>
                    )}
                </CardContent>
                <div className="p-6 pt-0 text-center text-sm text-muted-foreground">
                    Já tem uma conta?{" "}
                    <button onClick={onBackToLogin} className="underline underline-offset-4 hover:text-primary">
                        Fazer Login
                    </button>
                </div>
            </Card>
        </div>
    );
};

export default SignupPage;
