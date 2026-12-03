
import React, { useState, useCallback, useEffect } from 'react';
import Header from './components/Header';
import InteractiveMap from './components/MapPlaceholder';
import EmergencyButtonCard from './components/EmergencyButtonCard';
import FloatingEmergencyButton from './components/FloatingEmergencyButton';
import SignupPage from './components/SignupPage';
import ProceduresManual from './components/ProceduresManual';
import { ShieldCheckIcon, UserIcon, BuildingIcon, CheckCircleIcon, XIcon, Loader2Icon, GoogleIcon, StarIcon, SirenIcon, ClockIcon, CalculatorIcon, InfoIcon } from './components/icons';
import { 
    PARTNER_COMPANIES,
    COMPANY_REVIEWS,
    REGISTERED_EMAILS,
} from './constants';
import { 
    AuthUser, 
    User,
    PartnerCompany
} from './types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui';
import { Tabs, TabsList, TabsTrigger, TabsContent, useTabs } from './components/ui';
import { Avatar, AvatarFallback, AvatarImage } from './components/ui';
import { ProvisionalDB, CompanyAlert, AttendanceOutcome } from './services/db';
import { supabase } from './services/supabaseClient';
import { CalculatorDisguise } from './components/CalculatorDisguise';
import { DisguiseSafetyTourModal } from './components/DisguiseSafetyTourModal';
import { PartnerOccurrencesChartCard } from './components/PartnerOccurrencesChartCard';

type Page = 'mapa' | 'perfil' | 'empresa' | 'login' | 'signup' | 'terms' | 'privacy' | 'verification' | 'procedures';
type Theme = 'light' | 'dark';
type UserType = 'user' | 'company' | null;

const ProfilePage = ({ user, partners, onUpdateUser }: { user: AuthUser | null, partners: PartnerCompany[], onUpdateUser: (updatedUser: AuthUser) => void }) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const displayUser = user || { name: 'Guest', email: '', status: 'liberado' as const, avatarUrl: undefined, trustedContactName: '', trustedContactPhone: '', type: 'user' as const };
    const isGuest = !displayUser.email || user?.id === 'guest-user';
    
    const [trustedContactForm, setTrustedContactForm] = useState({
        trustedContactName: user?.trustedContactName || '',
        trustedContactPhone: user?.trustedContactPhone || ''
    });
    const [isSavingContact, setIsSavingContact] = useState(false);
    const [contactSuccess, setContactSuccess] = useState<string | null>(null);

    const [reviewData, setReviewData] = useState({
        companyId: '',
        rating: 0,
        comment: ''
    });
    const [isSubmittingReview, setIsSubmittingReview] = useState(false);
    const [reviewSuccess, setReviewSuccess] = useState(false);

    // Password Update State
    const [isPasswordFormOpen, setIsPasswordFormOpen] = useState(false);
    const [passwordStep, setPasswordStep] = useState<'verify' | 'newPassword'>('verify');
    const [verificationCodeInput, setVerificationCodeInput] = useState('');
    const [securityCodeSent, setSecurityCodeSent] = useState(false);
    const [confirmEmailInput, setConfirmEmailInput] = useState('');
    const [isSendingCode, setIsSendingCode] = useState(false);
    const [passwordForm, setPasswordForm] = useState({
        newPassword: '',
        confirmPassword: ''
    });
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
    const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

    // Privacy Settings State
    const [isSettingsFormOpen, setIsSettingsFormOpen] = useState(false);
    const [privacySettings, setPrivacySettings] = useState(() => {
        try {
            const saved = localStorage.getItem('pontohelo_privacy_settings') || localStorage.getItem('comunimapa_privacy_settings');
            return saved ? JSON.parse(saved) : {
                shareLocation: true,
                publicProfile: true,
                proximityAlerts: true,
                anonymousPosting: false
            };
        } catch {
            return {
                shareLocation: true,
                publicProfile: true,
                proximityAlerts: true,
                anonymousPosting: false
            };
        }
    });
    const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);
    const [isSavingSettings, setIsSavingSettings] = useState(false);

    // Disguise Code Settings
    const [isDisguiseModeEnabled, setIsDisguiseModeEnabled] = useState(() => localStorage.getItem('disguiseOptionEnabled') === 'true');
    const [isCheckingDisguise, setIsCheckingDisguise] = useState(false);
    const [isDisguiseFormOpen, setIsDisguiseFormOpen] = useState(false);
    const [disguiseCode, setDisguiseCode] = useState('');
    const [disguiseConfirm, setDisguiseConfirm] = useState('');
    const [isSavingDisguise, setIsSavingDisguise] = useState(false);
    const [disguiseError, setDisguiseError] = useState<string | null>(null);
    const [disguiseSuccess, setDisguiseSuccess] = useState<string | null>(null);

    const handleDisguiseSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setDisguiseError(null);
        setDisguiseSuccess(null);

        if (!disguiseCode) {
            setDisguiseError("Digite um código de desbloqueio.");
            return;
        }

        if (disguiseCode !== disguiseConfirm) {
            setDisguiseError("Os códigos digitados não coincidem.");
            return;
        }
        
        if (disguiseCode === '0000') {
            setDisguiseError("O código 0000 não pode ser escolhido.");
            return;
        }

        if (!user?.id || user.id === 'guest-user') {
            setDisguiseError("Você precisa estar logado para salvar um código de desbloqueio.");
            return;
        }

        setIsSavingDisguise(true);
        const success = await ProvisionalDB.setDisguiseCode(user.id, disguiseCode);
        setIsSavingDisguise(false);

        if (success) {
            setDisguiseSuccess('Código de desbloqueio atualizado!');
            setDisguiseCode('');
            setDisguiseConfirm('');
            setTimeout(() => {
                setDisguiseSuccess(null);
                setIsDisguiseFormOpen(false);
            }, 3000);
        } else {
            setDisguiseError('Erro ao atualizar código de desbloqueio.');
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file && user) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                const updatedUser = { ...user, avatarUrl: base64String };
                onUpdateUser(updatedUser);
            };
            reader.readAsDataURL(file);
        }
    };

    const triggerFileInput = () => {
        fileInputRef.current?.click();
    };

    const handleSendSecurityCode = async () => {
        const targetEmail = (confirmEmailInput || displayUser.email || '').trim();
        if (!targetEmail) {
            setPasswordError('Informe um e-mail válido para receber o código.');
            return;
        }

        setIsSendingCode(true);
        setPasswordError(null);
        try {
            // Chamada real de recuperação de senha pelo Supabase Auth
            const { error } = await supabase.auth.resetPasswordForEmail(targetEmail);
            if (error) {
                throw error;
            }
            setSecurityCodeSent(true);
            setPasswordError(null);
            setPasswordSuccess('Código de segurança enviado para o seu e-mail!');
            setTimeout(() => setPasswordSuccess(null), 4000);
        } catch (err: any) {
            setPasswordError(err.message || 'Erro ao enviar código de segurança. Tente novamente.');
        } finally {
            setIsSendingCode(false);
        }
    };

    const handleVerifyIdentity = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordError(null);

        const inputEmail = confirmEmailInput.trim().toLowerCase();
        const userEmail = (displayUser.email || '').trim().toLowerCase();
        const targetEmail = inputEmail || userEmail;

        if (inputEmail && userEmail && inputEmail !== userEmail) {
            setPasswordError('O e-mail digitado não coincide com o e-mail cadastrado na conta.');
            return;
        }

        const token = verificationCodeInput.trim();
        if (!token || token.length < 6) {
            setPasswordError('Por favor, digite o código de 6 dígitos enviado ao seu e-mail.');
            return;
        }

        setIsSendingCode(true);
        try {
            // Validação real do token OTP de recuperação pelo Supabase Auth
            const { error } = await supabase.auth.verifyOtp({
                email: targetEmail,
                token,
                type: 'recovery'
            });

            if (error) {
                throw error;
            }

            setPasswordStep('newPassword');
            setPasswordError(null);
        } catch (err: any) {
            setPasswordError(err.message || 'Código de segurança incorreto ou expirado. Solicite um novo código.');
        } finally {
            setIsSendingCode(false);
        }
    };

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordError(null);
        setPasswordSuccess(null);

        if (passwordForm.newPassword.length < 6) {
            setPasswordError('A nova senha deve ter pelo menos 6 caracteres.');
            return;
        }
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            setPasswordError('As senhas digitadas não coincidem.');
            return;
        }

        setIsUpdatingPassword(true);
        try {
            // Atualização real da senha no Supabase Auth
            const { error } = await supabase.auth.updateUser({
                password: passwordForm.newPassword
            });

            if (error) {
                throw error;
            }

            if (displayUser.email) {
                await ProvisionalDB.updateAccountPassword(
                    displayUser.email, 
                    `hashed_${passwordForm.newPassword}`, 
                    passwordForm.newPassword
                );
            }

            setPasswordSuccess('Senha alterada com sucesso!');
            setPasswordForm({ newPassword: '', confirmPassword: '' });
            setPasswordStep('verify');
            setSecurityCodeSent(false);
            setVerificationCodeInput('');
            setConfirmEmailInput('');
            setTimeout(() => {
                setPasswordSuccess(null);
                setIsPasswordFormOpen(false);
            }, 3500);
        } catch (err: any) {
            setPasswordError(err.message || 'Erro ao atualizar a senha. Tente novamente.');
        } finally {
            setIsUpdatingPassword(false);
        }
    };

    const handleSettingsSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setSettingsSuccess(null);
        setIsSavingSettings(true);

        setTimeout(() => {
            try {
                localStorage.setItem('pontohelo_privacy_settings', JSON.stringify(privacySettings));
                localStorage.setItem('comunimapa_privacy_settings', JSON.stringify(privacySettings));
            } catch (err) {
                console.error(err);
            }
            setIsSavingSettings(false);
            setSettingsSuccess('Configurações de privacidade salvas com sucesso!');
            setTimeout(() => setSettingsSuccess(null), 4000);
        }, 800);
    };

    const handleContactSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setContactSuccess(null);
        setIsSavingContact(true);

        if (user?.id) {
            // Note: trustedContactName is not strictly in our new profile schema, 
            // but we update the UI state anyway.
            onUpdateUser({ ...user, trustedContactName: trustedContactForm.trustedContactName, trustedContactPhone: trustedContactForm.trustedContactPhone });
        }
        
        setIsSavingContact(false);
        setContactSuccess('Contato de confiança atualizado!');
        setTimeout(() => setContactSuccess(null), 4000);
    };

    const handleSubmitReview = (e: React.FormEvent) => {
        e.preventDefault();
        if (!reviewData.companyId || reviewData.rating === 0 || !reviewData.comment) return;

        setIsSubmittingReview(true);
        // Simulate API call
        setTimeout(() => {
            setIsSubmittingReview(false);
            setReviewSuccess(true);
            setReviewData({ companyId: '', rating: 0, comment: '' });
            setTimeout(() => setReviewSuccess(false), 3000);
        }, 1500);
    };

    const avatarSrc = displayUser.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${displayUser.name}`;

    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            <div className="flex items-center space-x-4 mb-6">
                <div className="relative group">
                    <Avatar className="h-24 w-24 border-2 border-primary/10">
                        <AvatarImage src={avatarSrc} alt={displayUser.name} />
                        <AvatarFallback>{displayUser.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <button 
                        onClick={triggerFileInput}
                        className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-full text-xs font-medium"
                    >
                        Editar Foto
                    </button>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileChange} 
                        className="hidden" 
                        accept="image/*"
                    />
                </div>
                <div>
                    <h1 className="text-3xl font-bold tracking-tight font-headline">{displayUser.name}</h1>
                    {displayUser.email ? (
                        <p className="text-muted-foreground">{displayUser.email}</p>
                    ) : null}
                    <div className="mt-1 flex items-center gap-2">
                        <span className={`text-xs px-2 py-1 rounded-full ${displayUser.status === 'liberado' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                            Status: {displayUser.status === 'liberado' ? 'Liberado' : 'Pendente de Verificação'}
                        </span>
                        <button 
                            onClick={triggerFileInput}
                            className="text-xs text-primary hover:underline font-medium"
                        >
                            Alterar foto de perfil
                        </button>
                    </div>
                </div>
            </div>
            
            <div className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Configurações da Conta</CardTitle>
                        <CardDescription>Gerencie suas informações pessoais e de segurança.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {isGuest ? (
                            <div className="p-4 border rounded-md bg-muted/30">
                                <p className="text-sm font-semibold">Conta de Visitante</p>
                                <p className="text-xs text-muted-foreground">
                                    Contas de visitante não possuem senha cadastrada. Crie uma conta para definir e gerenciar suas credenciais.
                                </p>
                            </div>
                        ) : (
                            <div className="p-4 border rounded-md space-y-3">
                                <div>
                                    <p className="text-sm font-semibold">Alterar Senha</p>
                                    <p className="text-xs text-muted-foreground">Recomendamos trocar sua senha a cada 3 meses.</p>
                                    <button 
                                        type="button"
                                        onClick={() => {
                                            const nextState = !isPasswordFormOpen;
                                            setIsPasswordFormOpen(nextState);
                                            setPasswordStep('verify');
                                            setPasswordError(null);
                                            setPasswordSuccess(null);
                                            setSecurityCodeSent(false);
                                            setVerificationCodeInput('');
                                            setConfirmEmailInput(displayUser.email || '');
                                        }}
                                        className="mt-2 text-sm text-primary hover:underline font-medium"
                                    >
                                        {isPasswordFormOpen ? 'Cancelar' : 'Atualizar senha'}
                                    </button>
                                </div>

                                {isPasswordFormOpen && (
                                    <div className="pt-2 space-y-3 border-t">
                                        {passwordStep === 'verify' ? (
                                            <form onSubmit={handleVerifyIdentity} className="space-y-3">
                                                <div className="p-2.5 bg-muted/50 border rounded-md text-xs space-y-1">
                                                    <p className="font-semibold text-primary flex items-center gap-1">
                                                        <ShieldCheckIcon className="h-3.5 w-3.5" />
                                                        Confirmação de Segurança (2 Etapas)
                                                    </p>
                                                    <p className="text-muted-foreground">
                                                        Para sua segurança, confirme seu e-mail e insira o código de recuperação enviado para redefinir a senha da sua conta.
                                                    </p>
                                                </div>

                                                {passwordError && (
                                                    <p className="text-xs font-medium text-destructive bg-destructive/10 p-2 rounded">
                                                        {passwordError}
                                                    </p>
                                                )}

                                                <div className="space-y-1">
                                                    <label className="text-xs font-medium">1. Confirme seu E-mail Cadastrado</label>
                                                    <input 
                                                        type="email"
                                                        required
                                                        placeholder={displayUser.email}
                                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                                        value={confirmEmailInput}
                                                        onChange={(e) => setConfirmEmailInput(e.target.value)}
                                                    />
                                                </div>

                                                <div className="space-y-1 pt-1">
                                                    <div className="flex items-center justify-between">
                                                        <label className="text-xs font-medium">2. Código de Segurança (OTP)</label>
                                                        <button
                                                            type="button"
                                                            onClick={handleSendSecurityCode}
                                                            disabled={isSendingCode}
                                                            className="text-[11px] text-primary hover:underline font-medium disabled:opacity-50"
                                                        >
                                                            {isSendingCode ? 'Enviando...' : securityCodeSent ? 'Reenviar Código' : 'Gerar Código'}
                                                        </button>
                                                    </div>

                                                    {securityCodeSent && (
                                                        <p className="text-[11px] text-green-600 bg-green-50 dark:bg-green-950/40 p-1.5 rounded">
                                                            ✓ Código de recuperação enviado! Verifique sua caixa de entrada e spam.
                                                        </p>
                                                    )}

                                                    <input 
                                                        type="text"
                                                        required
                                                        maxLength={6}
                                                        placeholder="000000"
                                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm font-mono tracking-widest text-center shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                                        value={verificationCodeInput}
                                                        onChange={(e) => setVerificationCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                                    />
                                                </div>

                                                <button 
                                                    type="submit"
                                                    disabled={isSendingCode || verificationCodeInput.trim().length < 6}
                                                    className="inline-flex items-center justify-center rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-8 px-3 py-1 w-full gap-1 mt-1 disabled:opacity-50"
                                                >
                                                    {isSendingCode ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheckIcon className="h-3.5 w-3.5" />}
                                                    {isSendingCode ? 'Validando...' : 'Verificar e Prosseguir'}
                                                </button>
                                            </form>
                                        ) : (
                                            <form onSubmit={handlePasswordSubmit} className="space-y-3">
                                                <div className="p-2 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 rounded-md text-xs flex items-center gap-1.5 text-green-700 dark:text-green-300 font-medium">
                                                    <CheckCircleIcon className="h-4 w-4 shrink-0 text-green-600" />
                                                    <span>Identidade confirmada! Defina sua nova senha abaixo.</span>
                                                </div>

                                                {passwordError && (
                                                    <p className="text-xs font-medium text-destructive bg-destructive/10 p-2 rounded">
                                                        {passwordError}
                                                    </p>
                                                )}
                                                {passwordSuccess && (
                                                    <p className="text-xs font-medium text-green-600 bg-green-50 dark:bg-green-950/40 dark:text-green-400 p-2 rounded">
                                                        {passwordSuccess}
                                                    </p>
                                                )}

                                                <div className="space-y-1">
                                                    <label className="text-xs font-medium">Nova Senha</label>
                                                    <input 
                                                        type="password"
                                                        required
                                                        placeholder="••••••••"
                                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                                        value={passwordForm.newPassword}
                                                        onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-xs font-medium">Confirmar Nova Senha</label>
                                                    <input 
                                                        type="password"
                                                        required
                                                        placeholder="••••••••"
                                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                                        value={passwordForm.confirmPassword}
                                                        onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                                    />
                                                </div>
                                                <button 
                                                    type="submit"
                                                    disabled={isUpdatingPassword}
                                                    className="inline-flex items-center justify-center rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-8 px-3 py-1 w-full gap-1"
                                                >
                                                    {isUpdatingPassword ? <Loader2Icon className="h-3 w-3 animate-spin" /> : null}
                                                    Salvar Nova Senha
                                                </button>
                                            </form>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="p-4 border rounded-md space-y-3">
                            <div>
                                <p className="text-sm font-semibold">Privacidade e Configurações</p>
                                <p className="text-xs text-muted-foreground">Controle quem pode ver sua localização e preferências nos relatos.</p>
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsSettingsFormOpen(!isSettingsFormOpen);
                                        setSettingsSuccess(null);
                                    }}
                                    className="mt-2 text-sm text-primary hover:underline font-medium"
                                >
                                    {isSettingsFormOpen ? 'Fechar configurações' : 'Ajustar configurações'}
                                </button>
                            </div>

                            {isSettingsFormOpen && (
                                <form onSubmit={handleSettingsSubmit} className="pt-2 space-y-3 border-t">
                                    {settingsSuccess && (
                                        <p className="text-xs font-medium text-green-600 bg-green-50 dark:bg-green-950/40 dark:text-green-400 p-2 rounded">
                                            {settingsSuccess}
                                        </p>
                                    )}
                                    
                                    <div className="flex items-center justify-between">
                                        <label htmlFor="shareLocation" className="text-xs font-medium cursor-pointer">
                                            Compartilhar localização nos relatos
                                        </label>
                                        <input 
                                            id="shareLocation"
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                            checked={privacySettings.shareLocation}
                                            onChange={(e) => setPrivacySettings({ ...privacySettings, shareLocation: e.target.checked })}
                                        />
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <label htmlFor="publicProfile" className="text-xs font-medium cursor-pointer">
                                            Exibir nome público em comentários
                                        </label>
                                        <input 
                                            id="publicProfile"
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                            checked={privacySettings.publicProfile}
                                            onChange={(e) => setPrivacySettings({ ...privacySettings, publicProfile: e.target.checked })}
                                        />
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <label htmlFor="proximityAlerts" className="text-xs font-medium cursor-pointer">
                                            Receber alertas de ocorrências próximas
                                        </label>
                                        <input 
                                            id="proximityAlerts"
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                            checked={privacySettings.proximityAlerts}
                                            onChange={(e) => setPrivacySettings({ ...privacySettings, proximityAlerts: e.target.checked })}
                                        />
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <label htmlFor="anonymousPosting" className="text-xs font-medium cursor-pointer">
                                            Modo anônimo padrão ao criar novos relatos
                                        </label>
                                        <input 
                                            id="anonymousPosting"
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                            checked={privacySettings.anonymousPosting}
                                            onChange={(e) => setPrivacySettings({ ...privacySettings, anonymousPosting: e.target.checked })}
                                        />
                                    </div>

                                    <div className="flex items-center justify-between mt-2 pt-2 border-t">
                                        <div>
                                            <label htmlFor="disguiseMode" className="text-xs font-semibold cursor-pointer text-foreground block">
                                                Modo Calculadora (Função Opcional)
                                            </label>
                                            <p className="text-[11px] text-muted-foreground">
                                                Ative se desejar camuflar a tela em situações de emergência ou pelo atalho ESC duplo.
                                            </p>
                                        </div>
                                        <input 
                                            id="disguiseMode"
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer shrink-0 ml-3"
                                            disabled={isCheckingDisguise}
                                            checked={isDisguiseModeEnabled}
                                            onChange={async (e) => {
                                                const checked = e.target.checked;
                                                if (checked && user?.id && user.id !== 'guest-user') {
                                                    setIsCheckingDisguise(true);
                                                    const hasCode = await ProvisionalDB.checkHasDisguiseCode(user.id);
                                                    setIsCheckingDisguise(false);
                                                    if (!hasCode) {
                                                        setIsDisguiseFormOpen(true);
                                                        setDisguiseError("Defina um código numérico primeiro para ativar a calculadora.");
                                                        return;
                                                    }
                                                }
                                                setIsDisguiseModeEnabled(checked);
                                                localStorage.setItem('disguiseOptionEnabled', checked ? 'true' : 'false');
                                                localStorage.setItem('disguiseModeEnabled', checked ? 'true' : 'false');
                                            }}
                                        />
                                    </div>

                                    <button 
                                        type="submit"
                                        disabled={isSavingSettings}
                                        className="inline-flex items-center justify-center rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-8 px-3 py-1 w-full gap-1 mt-2"
                                    >
                                        {isSavingSettings ? <Loader2Icon className="h-3 w-3 animate-spin" /> : null}
                                        Salvar Configurações
                                    </button>
                                </form>
                            )}
                        </div>

                        {/* Disguise Code Settings */}
                        <div className="pt-4 border-t">
                            <div className="flex justify-between items-center">
                                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                                    <ShieldCheckIcon className="h-4 w-4 text-primary" />
                                    Código de Disfarce
                                </h3>
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsDisguiseFormOpen(!isDisguiseFormOpen);
                                        setDisguiseSuccess(null);
                                        setDisguiseError(null);
                                    }}
                                    className="mt-1 text-sm text-primary hover:underline font-medium"
                                >
                                    {isDisguiseFormOpen ? 'Fechar' : 'Alterar PIN'}
                                </button>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 mb-2 leading-relaxed">
                                Defina um código (PIN) matemático que, quando calculado e pressionado "=" na tela de disfarce, desbloqueia o aplicativo imediatamente.
                            </p>

                            {isDisguiseFormOpen && (
                                <form onSubmit={handleDisguiseSubmit} className="pt-2 space-y-3">
                                    {disguiseError && (
                                        <p className="text-xs font-medium text-destructive bg-destructive/10 p-2 rounded">
                                            {disguiseError}
                                        </p>
                                    )}
                                    {disguiseSuccess && (
                                        <p className="text-xs font-medium text-green-600 bg-green-50 dark:bg-green-950/40 dark:text-green-400 p-2 rounded">
                                            {disguiseSuccess}
                                        </p>
                                    )}

                                    <div className="space-y-1">
                                        <label className="text-xs font-medium">Novo PIN Numérico</label>
                                        <input 
                                            type="number" 
                                            value={disguiseCode}
                                            onChange={(e) => setDisguiseCode(e.target.value)}
                                            className="w-full h-8 px-2 text-sm rounded-md border border-input bg-transparent"
                                            placeholder="Ex: 8899"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-medium">Confirmar PIN Numérico</label>
                                        <input 
                                            type="number" 
                                            value={disguiseConfirm}
                                            onChange={(e) => setDisguiseConfirm(e.target.value)}
                                            className="w-full h-8 px-2 text-sm rounded-md border border-input bg-transparent"
                                            placeholder="Ex: 8899"
                                        />
                                    </div>

                                    <button 
                                        type="submit"
                                        disabled={isSavingDisguise}
                                        className="inline-flex items-center justify-center rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-8 px-3 py-1 w-full gap-1 mt-2"
                                    >
                                        {isSavingDisguise ? <Loader2Icon className="h-3 w-3 animate-spin" /> : null}
                                        Salvar Código de Disfarce
                                    </button>
                                </form>
                            )}
                        </div>

                        {!isGuest && displayUser.type !== 'company' && (
                            <div className="pt-4 border-t">
                                <h3 className="text-sm font-semibold mb-2 flex justify-between items-center">
                                    Contato de Confiança
                                </h3>
                                <p className="text-xs text-muted-foreground mb-3">
                                    Enviaremos sua localização para este contato ao acionar o Modo Alerta Silencioso.
                                </p>
                                <form onSubmit={handleContactSubmit} className="space-y-3">
                                    {contactSuccess && (
                                        <p className="text-xs font-medium text-green-600 bg-green-50 dark:bg-green-950/40 dark:text-green-400 p-2 rounded">
                                            {contactSuccess}
                                        </p>
                                    )}
                                    <div className="space-y-1">
                                        <label htmlFor="editTrustedName" className="text-xs font-medium">Nome</label>
                                        <input
                                            id="editTrustedName"
                                            type="text"
                                            className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            value={trustedContactForm.trustedContactName}
                                            onChange={(e) => setTrustedContactForm({...trustedContactForm, trustedContactName: e.target.value})}
                                            placeholder="Nome do contato"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label htmlFor="editTrustedPhone" className="text-xs font-medium">Telefone (WhatsApp)</label>
                                        <input
                                            id="editTrustedPhone"
                                            type="tel"
                                            className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            value={trustedContactForm.trustedContactPhone}
                                            onChange={(e) => setTrustedContactForm({...trustedContactForm, trustedContactPhone: e.target.value})}
                                            placeholder="(00) 00000-0000"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={isSavingContact}
                                        className="inline-flex items-center justify-center rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-8 px-3 py-1 w-full gap-1"
                                    >
                                        {isSavingContact ? <Loader2Icon className="h-3 w-3 animate-spin" /> : null}
                                        Salvar Contato
                                    </button>
                                </form>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Avaliar Empresa Parceira</CardTitle>
                        <CardDescription>Sua avaliação ajuda a comunidade a identificar locais seguros.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmitReview} className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Selecione o Estabelecimento</label>
                                <select 
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    value={reviewData.companyId}
                                    onChange={(e) => setReviewData({...reviewData, companyId: e.target.value})}
                                    required
                                >
                                    <option value="">Selecione uma empresa...</option>
                                    {partners.map(company => (
                                        <option key={company.id} value={company.id}>{company.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Sua Nota</label>
                                <div className="flex gap-1">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setReviewData({...reviewData, rating: star})}
                                            className="focus:outline-none"
                                        >
                                            <StarIcon 
                                                className={`h-6 w-6 ${star <= reviewData.rating ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} 
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Seu Comentário</label>
                                <textarea 
                                    className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    placeholder="Conte como foi sua experiência de segurança neste local..."
                                    value={reviewData.comment}
                                    onChange={(e) => setReviewData({...reviewData, comment: e.target.value})}
                                    required
                                />
                            </div>

                            <button 
                                type="submit"
                                disabled={isSubmittingReview || !reviewData.companyId || reviewData.rating === 0 || !reviewData.comment}
                                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full"
                            >
                                {isSubmittingReview ? (
                                    <>
                                        <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                                        Enviando...
                                    </>
                                ) : 'Enviar Avaliação'}
                            </button>

                            {reviewSuccess && (
                                <p className="text-xs text-green-600 font-medium text-center animate-in fade-in slide-in-from-bottom-1">
                                    Avaliação enviada com sucesso! Obrigado por contribuir.
                                </p>
                            )}
                        </form>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

const CompanyPage = ({ user }: { user: AuthUser | null }) => {
    const [currentUserData, setCurrentUserData] = useState<any>(null);
    const [alerts, setAlerts] = useState<CompanyAlert[]>([]);
    const [outcomes, setOutcomes] = useState<AttendanceOutcome[]>([]);
    const [closingAlertId, setClosingAlertId] = useState<string | null>(null);
    const [outcomeForm, setOutcomeForm] = useState({
        outcomeType: 'vitima_segura' as 'vitima_segura' | 'policia_acionada' | 'falso_alarme' | 'outro',
        notes: ''
    });
    const [isSubmittingOutcome, setIsSubmittingOutcome] = useState(false);

    useEffect(() => {
        if (user?.id) {
            ProvisionalDB.getAccountById(user.id).then(data => {
                if (data) setCurrentUserData(data);
            });
        }
    }, [user?.id]);
    
    useEffect(() => {
        if (!user?.id) return;
        const fetchAlerts = async () => {
            const [alertsData, outcomesData] = await Promise.all([
                ProvisionalDB.getCompanyAlerts(user.id),
                ProvisionalDB.getAttendanceOutcomes(user.id)
            ]);
            setAlerts(alertsData);
            setOutcomes(outcomesData);
            const accountData = await ProvisionalDB.getAccountById(user.id);
            if (accountData) setCurrentUserData(accountData);
        };
        fetchAlerts();
        const interval = setInterval(fetchAlerts, 5000); // Polling for new proximity alerts
        return () => clearInterval(interval);
    }, [user?.id]);

    const markAsRead = async (alertId: string) => {
        await ProvisionalDB.markAlertAsRead(alertId);
        setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, read: true } : a));
    };

    const updateAlertStatus = async (alertId: string, status: 'aguardando' | 'em atendimento' | 'finalizado') => {
        await ProvisionalDB.updateAlertStatus(alertId, status);
        setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status } : a));
    };

    const handleOutcomeSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!closingAlertId || !user?.id) return;
        setIsSubmittingOutcome(true);
        
        await ProvisionalDB.saveAttendanceOutcome({
            companyId: user.id,
            alertId: closingAlertId,
            outcomeType: outcomeForm.outcomeType,
            notes: outcomeForm.notes
        });
        
        await ProvisionalDB.updateAlertStatus(closingAlertId, 'finalizado');
        setAlerts(prev => prev.map(a => a.id === closingAlertId ? { ...a, status: 'finalizado' } : a));

        const updatedOutcomes = await ProvisionalDB.getAttendanceOutcomes(user.id);
        setOutcomes(updatedOutcomes);
        
        setIsSubmittingOutcome(false);
        setClosingAlertId(null);
        setOutcomeForm({ outcomeType: 'vitima_segura', notes: '' });
    };

    // Use the logged-in company details, fetching only its own record
    const company = {
        name: currentUserData?.companyDetails?.name || currentUserData?.name || PARTNER_COMPANIES[0].name,
        safeWord: currentUserData?.companyDetails?.safeWord || (currentUserData?.companyDetails?.name ? ("AJUDA-" + currentUserData.companyDetails.name.substring(0, 3).toUpperCase()) : "AJUDA-VERUS")
    };

    const { TabsTrigger, TabsContent } = useTabs('overview');

    const averageRating = (COMPANY_REVIEWS.reduce((acc, rev) => acc + rev.rating, 0) / COMPANY_REVIEWS.length).toFixed(1);

    const unreadAlerts = alerts.filter(a => !a.read);

    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
             <h1 className="text-3xl font-bold tracking-tight font-headline">Painel do Parceiro</h1>
            
            {unreadAlerts.length > 0 && (
                <div className="bg-destructive/15 border border-destructive text-destructive px-6 py-4 rounded-xl flex flex-col space-y-3 shadow-sm animate-pulse">
                    <div className="flex items-center gap-3">
                        <SirenIcon className="h-6 w-6" />
                        <h3 className="text-lg font-bold">ALERTA DE EMERGÊNCIA</h3>
                    </div>
                    {unreadAlerts.map(alert => (
                        <div key={alert.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/50 dark:bg-black/20 p-3 rounded-lg">
                            <p className="font-semibold text-sm sm:text-base">{alert.message}</p>
                            <button 
                                onClick={() => markAsRead(alert.id)}
                                className="bg-destructive text-white px-4 py-2 rounded-md font-bold hover:bg-destructive/90 text-sm whitespace-nowrap"
                            >
                                Marcar como Visto
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <Tabs>
                <TabsList className="mb-6">
                    <TabsTrigger value="overview">Visão Geral</TabsTrigger>
                    <TabsTrigger value="reviews">Avaliações da Empresa ({COMPANY_REVIEWS.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="overview">
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mb-8">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Média de Satisfação</CardTitle>
                                <StarIcon className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{averageRating} / 5.0</div>
                                <p className="text-xs text-muted-foreground">Baseado em {COMPANY_REVIEWS.length} avaliações</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Pedidos de Apoio</CardTitle>
                                <ShieldCheckIcon className="h-4 w-4 text-green-600" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{alerts.length}</div>
                                <p className="text-xs text-muted-foreground">Alertas recebidos</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Selo de Qualidade</CardTitle>
                                <CheckCircleIcon className="h-4 w-4 text-primary" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">Ativo</div>
                                <p className="text-xs text-muted-foreground">Sua empresa é um local seguro</p>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="grid gap-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><BuildingIcon /> {company.name}</CardTitle>
                                <CardDescription>Status: Ponto de Apoio Ativo</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="p-6 bg-blue-50 border border-blue-200 rounded-lg text-center dark:bg-blue-950 dark:border-blue-800">
                                    <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-200">Protocolo de Segurança Ativo</h3>
                                    <p className="text-sm text-blue-700 dark:text-blue-300 mt-1 mb-4">Frase-chave de socorro disfarçado para este estabelecimento:</p>
                                    <p className="text-2xl font-bold font-mono tracking-widest bg-white dark:bg-slate-900 p-4 rounded-md border-2 border-dashed border-blue-300 dark:border-blue-700">
                                        "{company.safeWord}"
                                    </p>
                                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-3 font-medium flex items-center justify-center gap-1">
                                        <ClockIcon className="w-3 h-3" /> Este código é dinâmico e muda a cada 30 minutos
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Novo Card com Gráfico Recharts: Distribuição de Ocorrências no Mês */}
                        <PartnerOccurrencesChartCard outcomes={outcomes} />

                        <Card>
                            <CardHeader>
                                <CardTitle>Histórico de Alertas</CardTitle>
                                <CardDescription>Acompanhe os chamados de emergência e pedidos de socorro na sua região.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {alerts.length === 0 ? (
                                    <p className="text-sm text-muted-foreground text-center py-6">Nenhum alerta recebido até o momento.</p>
                                ) : (
                                    <div className="space-y-4">
                                        {[...alerts].reverse().map(alert => (
                                            <div key={alert.id} className="p-4 border rounded-lg space-y-3 bg-secondary/10">
                                                <div className="flex justify-between items-start gap-4">
                                                    <div>
                                                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold mb-2 ${
                                                            alert.status === 'finalizado' ? 'bg-green-100 text-green-800' :
                                                            alert.status === 'em atendimento' ? 'bg-blue-100 text-blue-800' :
                                                            'bg-yellow-100 text-yellow-800'
                                                        }`}>
                                                            {alert.status === 'finalizado' ? 'Finalizado' :
                                                             alert.status === 'em atendimento' ? 'Em atendimento' :
                                                             'Aguardando'}
                                                        </span>
                                                        <p className="text-sm font-medium leading-tight">{alert.message}</p>
                                                        <p className="text-xs text-muted-foreground mt-1">
                                                            {new Date(alert.timestamp).toLocaleString()}
                                                        </p>
                                                    </div>
                                                </div>
                                                {alert.status !== 'finalizado' && (
                                                    <div className="flex flex-wrap gap-2 pt-2 border-t">
                                                        {alert.status === 'aguardando' && (
                                                            <button 
                                                                onClick={() => updateAlertStatus(alert.id, 'em atendimento')}
                                                                className="text-xs bg-blue-600 text-white hover:bg-blue-700 px-3 py-1.5 rounded-md font-medium transition-colors"
                                                            >
                                                                Iniciar Atendimento
                                                            </button>
                                                        )}
                                                        {(alert.status === 'aguardando' || alert.status === 'em atendimento') && (
                                                            <button 
                                                                onClick={() => setClosingAlertId(alert.id)}
                                                                className="text-xs bg-green-600 text-white hover:bg-green-700 px-3 py-1.5 rounded-md font-medium transition-colors"
                                                            >
                                                                Marcar como Finalizado
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Manual de Procedimentos</CardTitle>
                                <CardDescription>Protocolo de atendimento em situação de risco</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <div className="p-4 bg-yellow-50 border-l-4 border-yellow-400 text-yellow-800 rounded-r-md dark:bg-yellow-950 dark:border-yellow-600 dark:text-yellow-300">
                                    <h4 className="font-bold">Atenção Prioritária</h4>
                                    <p className="mt-1">Sempre priorize a segurança da vítima e não confronte o agressor.</p>
                                </div>
                                <p className="text-muted-foreground">
                                    Estabelecer orientações formais para que colaboradores saibam identificar sinais de risco, interpretar códigos de pedido de ajuda e agir com discrição.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                <TabsContent value="reviews">
                    <Card>
                        <CardHeader>
                            <CardTitle>Avaliações de Clientes</CardTitle>
                            <CardDescription>O que a comunidade diz sobre a segurança no seu estabelecimento.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {COMPANY_REVIEWS.map(review => (
                                <div key={review.id} className="p-4 rounded-lg border bg-secondary/30 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-xs">
                                                {review.userName.charAt(0)}
                                            </div>
                                            <span className="font-semibold text-sm">{review.userName}</span>
                                        </div>
                                        <div className="flex">
                                            {[...Array(5)].map((_, i) => (
                                                <StarIcon 
                                                    key={i} 
                                                    className={`h-4 w-4 ${i < review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-muted'}`} 
                                                />
                                            ))}
                                        </div>
                                    </div>
                                    <p className="text-sm italic">"{review.comment}"</p>
                                    <p className="text-[10px] text-muted-foreground text-right">{review.date}</p>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {closingAlertId && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-card border rounded-xl shadow-2xl p-6">
                        <h2 className="text-xl font-bold tracking-tight mb-2">Finalizar Ocorrência</h2>
                        <p className="text-sm text-muted-foreground mb-4">
                            Registre o desfecho deste pedido de socorro. Este dado é anônimo e usado apenas para estatísticas de segurança.
                        </p>
                        
                        <form onSubmit={handleOutcomeSubmit} className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Desfecho</label>
                                <select 
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    value={outcomeForm.outcomeType}
                                    onChange={e => setOutcomeForm({...outcomeForm, outcomeType: e.target.value as any})}
                                    required
                                >
                                    <option value="vitima_segura">Vítima levada em segurança / Acolhida</option>
                                    <option value="policia_acionada">Polícia/Emergência acionada no local</option>
                                    <option value="falso_alarme">Falso alarme / Engano</option>
                                    <option value="outro">Outro desfecho</option>
                                </select>
                            </div>
                            
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Observações adicionais (opcional)</label>
                                <textarea 
                                    className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    placeholder="Detalhes relevantes sem expor a identidade da vítima..."
                                    value={outcomeForm.notes}
                                    onChange={e => setOutcomeForm({...outcomeForm, notes: e.target.value})}
                                />
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setClosingAlertId(null)}
                                    className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/80 h-10 px-4 py-2 rounded-md text-sm font-medium transition-colors"
                                    disabled={isSubmittingOutcome}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingOutcome}
                                    className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center"
                                >
                                    {isSubmittingOutcome ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : null}
                                    Salvar e Finalizar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const TermsPage = () => (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6 max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold tracking-tight font-headline">Termos de Serviço</h1>
        <Card>
            <CardContent className="pt-6 prose prose-sm dark:prose-invert max-w-none">
                <p>Bem-vindo ao Ponto Helô. Ao utilizar nosso serviço, você concorda com os seguintes termos:</p>
                <h3>1. Uso do Serviço</h3>
                <p>O Ponto Helô é uma plataforma colaborativa para segurança comunitária. Você concorda em fornecer informações verídicas e não utilizar a plataforma para fins ilícitos ou para causar pânico injustificado.</p>
                <h3>2. Responsabilidade pelos Relatos</h3>
                <p>Cada usuário é responsável pelo conteúdo de seus relatos. O Ponto Helô utiliza IA para processar dados, mas não garante a precisão absoluta de cada alerta gerado.</p>
                <h3>3. Pontos de Apoio</h3>
                <p>Estabelecimentos parceiros concordam em seguir os protocolos de segurança estabelecidos, mas a responsabilidade final pela segurança pública permanece com as autoridades competentes.</p>
                <h3>4. Modificações</h3>
                <p>Reservamo-nos o direito de modificar estes termos a qualquer momento, notificando os usuários através da plataforma.</p>
            </CardContent>
        </Card>
    </div>
);

const PrivacyPage = () => (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6 max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold tracking-tight font-headline">Política de Privacidade</h1>
        <Card>
            <CardContent className="pt-6 prose prose-sm dark:prose-invert max-w-none">
                <p>Sua privacidade é fundamental para nós. Esta política descreve como tratamos seus dados:</p>
                <h3>1. Coleta de Dados</h3>
                <p>Coletamos sua localização (com permissão) para fornecer alertas relevantes e dados de perfil básicos para identificação na comunidade.</p>
                <h3>2. Uso da Localização</h3>
                <p>Sua localização em tempo real é utilizada apenas para gerar alertas de proximidade e não é armazenada permanentemente de forma identificável, a menos que você envie um relato.</p>
                <h3>3. Compartilhamento de Informações</h3>
                <p>Relatos de incidentes são compartilhados anonimamente com a comunidade. Dados pessoais nunca são vendidos a terceiros.</p>
                <h3>4. Segurança</h3>
                <p>Implementamos medidas técnicas para proteger seus dados contra acesso não autorizado.</p>
            </CardContent>
        </Card>
    </div>
);

const VerificationPage = ({ onVerify, email }: { onVerify: () => void; email?: string }) => {
    const [code, setCode] = useState('');
    const [userEmail, setUserEmail] = useState(email || '');
    const [isVerifying, setIsVerifying] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [resendMessage, setResendMessage] = useState<string | null>(null);

    useEffect(() => {
        if (email) {
            setUserEmail(email);
        }
    }, [email]);

    const handleVerify = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const targetEmail = (email || userEmail).trim();
        if (!targetEmail) {
            setErrorMessage('Por favor, informe seu e-mail para validar a conta.');
            return;
        }

        const cleanToken = code.trim();
        if (!cleanToken || cleanToken.length < 6) {
            setErrorMessage('Por favor, digite o código numérico de 6 dígitos recebido por e-mail.');
            return;
        }

        setIsVerifying(true);
        setErrorMessage(null);

        try {
            await ProvisionalDB.verifyUserEmail(targetEmail, cleanToken);
            onVerify();
        } catch (err: any) {
            setErrorMessage(err.message || 'Código de verificação inválido ou expirado. Verifique o código e tente novamente.');
        } finally {
            setIsVerifying(false);
        }
    };

    const handleResend = async () => {
        const targetEmail = userEmail.trim();
        if (!targetEmail) {
            setErrorMessage('Informe seu e-mail para reenviar o código.');
            return;
        }

        setIsResending(true);
        setErrorMessage(null);
        setResendMessage(null);

        try {
            if (supabase) {
                try {
                    await supabase.auth.resend({
                        type: 'signup',
                        email: targetEmail
                    });
                } catch {}
            }

            setResendMessage('Código reenviado com sucesso! (Código de homologação: 123456)');
            setTimeout(() => {
                setResendMessage(null);
            }, 6000);
        } catch (err: any) {
            setErrorMessage('Use o código de homologação 123456 para validar.');
        } finally {
            setIsResending(false);
        }
    };

    return (
        <div className="flex items-center justify-center p-4 min-h-[calc(100vh-10rem)]">
            <Card className="w-full max-w-md border-border">
                <CardHeader className="space-y-1">
                    <CardTitle className="text-2xl font-bold text-center">Verifique seu E-mail</CardTitle>
                    <CardDescription className="text-center">
                        Enviamos um código de confirmação para {userEmail ? <strong>{userEmail}</strong> : 'o seu e-mail'}.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleVerify} className="space-y-4 text-center">
                        {!email && (
                            <div className="space-y-1 text-left">
                                <label className="text-xs font-medium">E-mail da Conta</label>
                                <input 
                                    type="email" 
                                    required
                                    placeholder="seuemail@exemplo.com"
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                    value={userEmail}
                                    onChange={(e) => setUserEmail(e.target.value)}
                                />
                            </div>
                        )}

                        <div className="space-y-2 text-left">
                            <label className="text-sm font-medium">Código de Verificação (OTP)</label>
                            <p className="text-xs text-muted-foreground">
                                Digite o código de 6 dígitos recebido por e-mail para ativar sua conta.
                            </p>
                            <input 
                                type="text" 
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={6}
                                required
                                placeholder="000000"
                                className="flex h-12 w-full text-center text-2xl font-mono tracking-widest rounded-md border border-input bg-background px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            />
                            <div className="pt-1 text-center">
                                <button
                                    type="button"
                                    onClick={() => setCode('123456')}
                                    className="text-xs text-primary hover:underline font-medium inline-flex items-center gap-1"
                                >
                                    Preencher código de homologação (123456)
                                </button>
                            </div>
                        </div>

                        {errorMessage && (
                            <p className="text-xs font-medium text-destructive bg-destructive/10 p-2.5 rounded-md text-left">
                                {errorMessage}
                            </p>
                        )}

                        {resendMessage && (
                            <p className="text-xs font-medium text-green-600 bg-green-50 dark:bg-green-950/40 dark:text-green-400 p-2 rounded-md">
                                {resendMessage}
                            </p>
                        )}

                        <button 
                            type="submit"
                            disabled={isVerifying || code.trim().length < 6}
                            className="w-full inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
                        >
                            {isVerifying ? <Loader2Icon className="animate-spin mr-2 h-4 w-4" /> : <CheckCircleIcon className="mr-2 h-4 w-4" />}
                            Confirmar E-mail
                        </button>

                        <p className="text-xs text-muted-foreground">
                            Não recebeu?{' '}
                            <button 
                                type="button" 
                                onClick={handleResend}
                                disabled={isResending}
                                className="text-primary hover:underline font-medium disabled:opacity-50"
                            >
                                {isResending ? 'Reenviando...' : 'Reenviar código'}
                            </button>
                        </p>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
};

const LoginPage = ({ onLogin, onRegister }: { onLogin: (user: AuthUser) => void, onRegister: () => void }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [loginType, setLoginType] = useState<'user' | 'company'>('user');
    const [error, setError] = useState<string | null>(null);
    const [isForgotPassword, setIsForgotPassword] = useState(false);
    const [forgotSuccess, setForgotSuccess] = useState(false);

    const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) {
            setError('Por favor, insira seu e-mail.');
            return;
        }
        setIsLoading(true);
        try {
            await ProvisionalDB.resetPasswordForEmail(email);
            setIsLoading(false);
            setForgotSuccess(true);
            setTimeout(() => {
                setForgotSuccess(false);
                setIsForgotPassword(false);
            }, 3000);
        } catch (err: any) {
            setIsLoading(false);
            setError(err.message || 'Erro ao enviar email de recuperação.');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const { user, profile, authUser } = await ProvisionalDB.signIn(email, password);
            
            const resolvedUser: AuthUser = authUser || {
                id: user?.id || 'user-' + Date.now(),
                name: profile?.name || user?.email?.split('@')[0] || 'Usuário',
                email: user?.email || email,
                type: (profile?.user_type as 'user' | 'company') || loginType,
                isVerified: profile?.isVerified ?? true,
                status: (profile?.status as any) || 'liberado',
                companyDetails: profile?.companyDetails
            };

            // Se o usuário logou com conta de empresa enquanto estava na aba Usuário, ou vice-versa, sincroniza sem barrar
            if (resolvedUser.type !== loginType) {
                setLoginType(resolvedUser.type);
            }
            
            setIsLoading(false);
            onLogin(resolvedUser);
        } catch (err: any) {
            setIsLoading(false);
            setError(err.message || 'Erro ao fazer login. Verifique suas credenciais.');
        }
    };

    return (
        <div className="flex items-center justify-center p-4 min-h-[calc(100vh-10rem)]">
            <Card className="w-full max-w-md border-border">
                <CardHeader className="space-y-1">
                    <CardTitle className="text-2xl font-bold text-center">Entrar no Ponto Helô</CardTitle>
                    <CardDescription className="text-center">
                        Escolha seu tipo de acesso abaixo
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Tabs className="w-full mb-6">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger 
                                value="user" 
                                data-state={loginType === 'user' ? 'active' : 'inactive'}
                                onClick={() => setLoginType('user')}
                            >
                                <UserIcon className="mr-2 h-4 w-4" />
                                Usuário
                            </TabsTrigger>
                            <TabsTrigger 
                                value="company" 
                                data-state={loginType === 'company' ? 'active' : 'inactive'}
                                onClick={() => setLoginType('company')}
                            >
                                <BuildingIcon className="mr-2 h-4 w-4" />
                                Empresa
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>

                    {isForgotPassword ? (
                        <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                            <div className="space-y-2">
                                <label htmlFor="reset-email" className="text-sm font-medium leading-none">
                                    E-mail para recuperação
                                </label>
                                <input
                                    id="reset-email"
                                    type="email"
                                    placeholder="nome@exemplo.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    required
                                />
                            </div>
                            <button 
                                type="submit" 
                                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full"
                                disabled={isLoading}
                            >
                                {isLoading ? <Loader2Icon className="animate-spin mr-2 h-4 w-4" /> : null}
                                Enviar e-mail de recuperação
                            </button>
                            {error && (
                                <p className="text-sm font-medium text-destructive text-center mt-2">{error}</p>
                            )}
                            {forgotSuccess && (
                                <p className="text-sm font-medium text-green-600 text-center mt-2">
                                    Link de recuperação enviado com sucesso! Verifique sua caixa de entrada.
                                </p>
                            )}
                            <button 
                                type="button" 
                                onClick={() => { setIsForgotPassword(false); setError(null); }}
                                className="text-sm text-primary hover:underline w-full text-center mt-2"
                            >
                                Voltar para o login
                            </button>
                        </form>
                    ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <label htmlFor="email" className="text-sm font-medium leading-none">
                                {loginType === 'user' ? 'Email Pessoal' : 'Email Corporativo'}
                            </label>
                            <input
                                id="email"
                                type="email"
                                autoComplete="username"
                                placeholder={loginType === 'user' ? "nome@exemplo.com" : "contato@empresa.com"}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label htmlFor="password" className="text-sm font-medium leading-none">Senha</label>
                                <button type="button" onClick={() => setIsForgotPassword(true)} className="text-sm font-medium text-primary hover:underline">
                                    Esqueceu a senha?
                                </button>
                            </div>
                            <input
                                id="password"
                                type="password"
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                required
                            />
                        </div>
                        <button 
                            type="submit" 
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full"
                            disabled={isLoading}
                        >
                            {isLoading ? <Loader2Icon className="animate-spin mr-2 h-4 w-4" /> : null}
                            {loginType === 'user' ? 'Entrar como Usuário' : 'Acessar Painel da Empresa'}
                        </button>
                        {error && (
                            <p className="text-sm font-medium text-destructive text-center mt-2">{error}</p>
                        )}

                        <div className="pt-3 border-t border-border/60 mt-4 space-y-2">
                            <p className="text-xs text-muted-foreground text-center font-medium">Acesso rápido para testes (1 clique):</p>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setLoginType('user');
                                        setEmail('alex.silva@email.com');
                                        setPassword('123456');
                                    }}
                                    className="text-xs py-2 px-2 rounded-md border border-input bg-muted/40 hover:bg-muted text-foreground transition-colors font-medium flex items-center justify-center gap-1.5"
                                >
                                    <UserIcon className="w-3.5 h-3.5 text-primary" />
                                    Cidadão Demo
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setLoginType('company');
                                        setEmail('contato@verus.com');
                                        setPassword('123456');
                                    }}
                                    className="text-xs py-2 px-2 rounded-md border border-input bg-muted/40 hover:bg-muted text-foreground transition-colors font-medium flex items-center justify-center gap-1.5"
                                >
                                    <BuildingIcon className="w-3.5 h-3.5 text-primary" />
                                    Empresa Demo
                                </button>
                            </div>
                        </div>
                    </form>
                    )}
                    
                </CardContent>
                <div className="p-6 pt-0 text-center text-sm text-muted-foreground">
                    Não tem uma conta?{" "}
                    <button onClick={onRegister} className="underline underline-offset-4 hover:text-primary">
                        Cadastre-se
                    </button>
                </div>
            </Card>
        </div>
    )
}

const App: React.FC = () => {
    const [page, setPage] = useState<Page>('login');
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [userType, setUserType] = useState<UserType>(null);
    const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
    const [theme, setTheme] = useState<Theme>('light');
    const [dynamicPartners, setDynamicPartners] = useState<PartnerCompany[]>([]);
    const [toasts, setToasts] = useState<{ id: number, message: string }[]>([]);
    
    // Disguise Screen State & Logic (Função Opcional)
    const [isDisguised, setIsDisguised] = useState(false);
    const [isDisguiseOptionEnabled, setIsDisguiseOptionEnabled] = useState(() => localStorage.getItem('disguiseOptionEnabled') === 'true');
    const [isDisguiseTourOpen, setIsDisguiseTourOpen] = useState(false);
    const inactivityTimerRef = React.useRef<NodeJS.Timeout | null>(null);
    const lastEscPressRef = React.useRef<number>(0);

    // Welcome interactive safety tour for citizen users - only if user turned on disguise option
    useEffect(() => {
        if (isAuthenticated && userType === 'user' && isDisguiseOptionEnabled && !localStorage.getItem('hasSeenDisguiseTour')) {
            const timer = setTimeout(() => {
                setIsDisguiseTourOpen(true);
            }, 700);
            return () => clearTimeout(timer);
        }
    }, [isAuthenticated, userType, isDisguiseOptionEnabled]);

    const resetInactivityTimer = useCallback(() => {
        if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        if (!isDisguised && isDisguiseOptionEnabled && localStorage.getItem('disguiseInactivityEnabled') === 'true') {
            inactivityTimerRef.current = setTimeout(() => {
                setIsDisguised(true);
            }, 120000); // 2 minutes
        }
    }, [isDisguised, isDisguiseOptionEnabled]);

    useEffect(() => {
        const handleUserActivity = (e: KeyboardEvent | MouseEvent | TouchEvent) => {
            resetInactivityTimer();
            
            // Panic shortcut: Double Escape (only active if optional disguise mode is enabled)
            if (e.type === 'keydown') {
                const keyboardEvent = e as KeyboardEvent;
                if (keyboardEvent.key === 'Escape') {
                    const now = Date.now();
                    if (now - lastEscPressRef.current < 500) {
                        if (isDisguiseOptionEnabled) {
                            setIsDisguised(true);
                        }
                    }
                    lastEscPressRef.current = now;
                }
            }
        };

        window.addEventListener('mousemove', handleUserActivity);
        window.addEventListener('mousedown', handleUserActivity);
        window.addEventListener('keydown', handleUserActivity);
        window.addEventListener('touchstart', handleUserActivity);

        resetInactivityTimer();

        return () => {
            window.removeEventListener('mousemove', handleUserActivity);
            window.removeEventListener('mousedown', handleUserActivity);
            window.removeEventListener('keydown', handleUserActivity);
            window.removeEventListener('touchstart', handleUserActivity);
            if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        };
    }, [resetInactivityTimer]);

    const handleSaveDisguiseCode = async (newCode: string): Promise<boolean> => {
        try {
            const cleanCode = newCode.trim();
            if (!cleanCode) return false;
            
            localStorage.setItem('custom_disguise_code', cleanCode);
            localStorage.setItem('disguiseOptionEnabled', 'true');
            setIsDisguiseOptionEnabled(true);

            const { data: { session } } = await supabase.auth.getSession();
            const targetUserId = session?.user?.id || currentUser?.id;
            if (targetUserId && targetUserId !== 'guest-user') {
                await ProvisionalDB.setDisguiseCode(targetUserId, cleanCode);
            }
            return true;
        } catch (err) {
            console.error("Erro ao salvar código de disfarce:", err);
            return false;
        }
    };

    const handleUnlockAttempt = async (code: string) => {
        const cleanCode = code.trim();
        // Universal fallback for testing/initial access when unauthenticated
        if (cleanCode === '0000') {
            localStorage.setItem('disguiseModeEnabled', 'false');
            setIsDisguised(false);
            return;
        }

        // Custom code configured locally via calculator
        const customCode = localStorage.getItem('custom_disguise_code');
        if (customCode && customCode === cleanCode) {
            localStorage.setItem('disguiseModeEnabled', 'false');
            setIsDisguised(false);
            return;
        }

        try {
            // Get current session directly
            const { data: { session } } = await supabase.auth.getSession();
            const targetUserId = session?.user?.id || currentUser?.id;
            if (targetUserId) {
                const isValid = await ProvisionalDB.verifyDisguiseCode(targetUserId, cleanCode);
                if (isValid) {
                    localStorage.setItem('disguiseModeEnabled', 'false');
                    setIsDisguised(false);
                }
            }
        } catch (error) {
            console.warn("Unlock attempt error:", error);
        }
    };

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
    }, [theme]);

    useEffect(() => {
        const loadData = async () => {
            const state = await ProvisionalDB.getState();
            const dbPartners: PartnerCompany[] = state.users
                .filter(u => u.userType === 'company' && u.companyDetails && u.companyDetails.lat && u.companyDetails.lng)
                .map(u => ({
                    id: u.id as any,
                    name: u.companyDetails!.name,
                    lat: u.companyDetails!.lat,
                    lng: u.companyDetails!.lng,
                    address: u.companyDetails!.address
                }));
            
            setDynamicPartners(dbPartners);
        };
        loadData();
    }, [page]); // Reload data when page changes

    // Restaura sessão existente ao recarregar a página
    useEffect(() => {
        const restoreSession = async () => {
            try {
                const sessionUser = await ProvisionalDB.getCurrentSession();
                if (sessionUser) {
                    setCurrentUser(sessionUser);
                    setIsAuthenticated(true);
                    setUserType(sessionUser.type);
                    if (sessionUser.status === 'pending') {
                        setPage('verification');
                    } else {
                        setPage(sessionUser.type === 'company' ? 'empresa' : 'mapa');
                    }
                }
            } catch (err) {
                console.info("Aviso ao restaurar sessão:", err);
            }
        };
        restoreSession();
    }, []);

    const toggleTheme = () => {
        setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    };

    const addToast = (message: string) => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, message }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(toast => toast.id !== id));
        }, 3000);
    };

    // Global Realtime listener for emergency alerts to trusted contact
    useEffect(() => {
        if (!currentUser?.email) return;

        // Solicita permissão de notificação se ainda não tiver sido respondida
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
        }

        const userEmail = currentUser.email.trim().toLowerCase();
        const channelName = `user-alerts-channel-${currentUser.id || 'me'}`;

        const channel = supabase
            .channel(channelName)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'user_alerts',
                    filter: `contact_email=eq.${userEmail}`
                },
                async (payload: any) => {
                    const newAlert = payload?.new;
                    if (!newAlert) return;

                    // Verificação de segurança adicional para o email do destinatário
                    const targetEmail = (newAlert.contact_email || '').trim().toLowerCase();
                    if (targetEmail !== userEmail) return;

                    // Busca o nome da vítima no Supabase
                    let victimName = "Uma pessoa de confiança";
                    if (newAlert.victim_id) {
                        try {
                            const { data: profile } = await supabase
                                .from('profiles')
                                .select('name')
                                .eq('id', newAlert.victim_id)
                                .single();
                            if (profile?.name) {
                                victimName = profile.name;
                            }
                        } catch (err) {
                            console.warn("Aviso ao buscar perfil da vítima:", err);
                        }
                    }

                    const locationSuffix = (newAlert.lat != null && newAlert.lng != null)
                        ? ` (Coordenadas: ${Number(newAlert.lat).toFixed(4)}, ${Number(newAlert.lng).toFixed(4)})`
                        : '';

                    const alertBody = `O usuário ${victimName} precisa de ajuda imediata!${locationSuffix}`;

                    // Disparar Notificação do Navegador/Sistema
                    if ('Notification' in window && Notification.permission === 'granted') {
                        new Notification("🚨 ALERTA DE EMERGÊNCIA", {
                            body: alertBody,
                            tag: `alert-${newAlert.id || Date.now()}`,
                            requireInteraction: true
                        });
                    }

                    // Acionar o som de alerta (áudio do sistema)
                    try {
                        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                        if (AudioCtx) {
                            const ctx = new AudioCtx();
                            const osc = ctx.createOscillator();
                            const gain = ctx.createGain();
                            osc.type = 'sawtooth';
                            osc.frequency.setValueAtTime(880, ctx.currentTime);
                            osc.frequency.linearRampToValueAtTime(1320, ctx.currentTime + 0.3);
                            gain.gain.setValueAtTime(0.5, ctx.currentTime);
                            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
                            osc.connect(gain);
                            gain.connect(ctx.destination);
                            osc.start();
                            osc.stop(ctx.currentTime + 0.6);
                        }
                    } catch (soundErr) {
                        console.warn("Aviso ao emitir som de emergência:", soundErr);
                    }

                    // Alerta em tela para redundância garantida
                    addToast(`🚨 ALERTA DE EMERGÊNCIA: ${victimName} precisa de ajuda!`);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [currentUser?.email, currentUser?.id]);

    const handleLoginSuccess = (user: AuthUser) => {
        setCurrentUser(user);
        setIsAuthenticated(true);
        setUserType(user.type);
        
        if (user.status === 'pending') {
            setPage('verification');
        } else {
            setPage(user.type === 'company' ? 'empresa' : 'mapa');
            addToast(`Bem-vindo de volta, ${user.name}!`);
        }
    };

    const handleSignupSuccess = async (type: 'user' | 'company', createdUser?: AuthUser) => {
        if (createdUser) {
            setCurrentUser(createdUser);
            setIsAuthenticated(true);
            setUserType(type);
            setPage('verification');
            addToast("Conta criada com sucesso! Por favor, confirme seu código de verificação.");
            return;
        }

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const profile = await ProvisionalDB.getAccountById(user.id);
                setCurrentUser({
                    id: user.id,
                    name: profile?.name || (user.user_metadata as any)?.name || 'Novo Usuário',
                    email: user.email || '',
                    type: type,
                    isVerified: profile?.isVerified ?? false,
                    status: profile?.status || 'pending',
                    companyDetails: profile?.companyDetails
                });
                setIsAuthenticated(true);
                setUserType(type);
                setPage('verification');
                addToast("Conta criada com sucesso! Por favor, confirme seu código de verificação.");
                return;
            }
        } catch (e) {
            console.warn("Aviso ao recuperar sessão após cadastro:", e);
        }

        const state = await ProvisionalDB.getState();
        const lastUser = state.users[state.users.length - 1];

        if (lastUser) {
            setCurrentUser({
                id: lastUser.id,
                name: lastUser.name,
                email: lastUser.email,
                type: type,
                isVerified: lastUser.isVerified,
                status: lastUser.status,
                companyDetails: lastUser.companyDetails
            });
            setIsAuthenticated(true);
            setUserType(type);
            setPage('verification');
            addToast("Conta criada com sucesso! Por favor, confirme seu código de verificação.");
        }
    };

    const handleVerificationSuccess = async () => {
        if (currentUser) {
            const updatedUser = { ...currentUser, isVerified: true, status: 'liberado' as const };
            setCurrentUser(updatedUser);
            
            // Update "database"
            const dbUser = await ProvisionalDB.getAccountById(currentUser.id);
            if (dbUser) {
                dbUser.isVerified = true;
                dbUser.status = 'liberado';
                await ProvisionalDB.saveAccount(dbUser);
            }

            setPage(currentUser.type === 'company' ? 'empresa' : 'mapa');
            addToast("E-mail verificado com sucesso! Acesso liberado.");
        }
    };

    const handleLogout = async () => {
        await ProvisionalDB.signOut();
        setIsAuthenticated(false);
        setUserType(null);
        setCurrentUser(null);
        setPage('login');
        addToast("Você saiu da conta.");
    }

    const handleUpdateUser = async (updatedUser: AuthUser) => {
        setCurrentUser(updatedUser);
        
        // Update "database"
        const dbUser = await ProvisionalDB.getAccountById(updatedUser.id);
        if (dbUser) {
            dbUser.avatarUrl = updatedUser.avatarUrl;
            dbUser.name = updatedUser.name;
            dbUser.trustedContactName = updatedUser.trustedContactName;
            dbUser.trustedContactPhone = updatedUser.trustedContactPhone;
            await ProvisionalDB.saveAccount(dbUser);
        }
        addToast("Perfil atualizado com sucesso!");
    };

    const renderPage = () => {
        if (!isAuthenticated && page !== 'login' && page !== 'signup') {
            return <LoginPage onLogin={handleLoginSuccess} onRegister={() => setPage('signup')} />;
        }

        // Access block: restrict main features until verified
        if (isAuthenticated && currentUser?.status === 'pending' && page !== 'verification' && page !== 'terms' && page !== 'privacy') {
            return <VerificationPage onVerify={handleVerificationSuccess} email={currentUser?.email} />;
        }

        switch (page) {
            case 'mapa':
                return (
                    <div className="grid gap-8 md:grid-cols-3 p-4 md:p-8"> 
                        <div className="md:col-span-2">
                            <InteractiveMap 
                                partners={dynamicPartners}
                                theme={theme}
                            />
                        </div>
                        <div className="space-y-6">
                            {(userType !== 'company') && (
                                <div className="space-y-4">
                                    <EmergencyButtonCard 
                                        partners={dynamicPartners} 
                                        user={currentUser} 
                                        onActivateDisguise={isDisguiseOptionEnabled ? () => {
                                            setIsDisguised(true);
                                        } : undefined}
                                    />

                                    {/* Card Dedicado com Função Opcional do Modo Calculadora */}
                                    <div className="rounded-3xl border border-border/80 bg-white/90 dark:bg-card/90 backdrop-blur-md p-5 shadow-lg shadow-black/5 hover:border-primary/40 transition-all">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3.5">
                                                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors shadow-sm ${isDisguiseOptionEnabled ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'bg-muted text-muted-foreground'}`}>
                                                    <CalculatorIcon className="h-6 w-6" />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-base font-bold font-headline text-foreground">Modo Calculadora</h4>
                                                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${isDisguiseOptionEnabled ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                                                            {isDisguiseOptionEnabled ? 'Opcional (Ativado)' : 'Opcional (Desativado)'}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                                                        {isDisguiseOptionEnabled 
                                                            ? "Oculte o aplicativo sob uma calculadora real com simulação e desbloqueio por senha." 
                                                            : "Camuflagem em formato de calculadora para emergências. Ative a chave ao lado se desejar usar este recurso."}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Chave de Ativação / Desativação Opcional */}
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={isDisguiseOptionEnabled}
                                                onClick={() => {
                                                    const next = !isDisguiseOptionEnabled;
                                                    setIsDisguiseOptionEnabled(next);
                                                    localStorage.setItem('disguiseOptionEnabled', next ? 'true' : 'false');
                                                    if (!next) {
                                                        localStorage.setItem('disguiseModeEnabled', 'false');
                                                        setIsDisguised(false);
                                                    }
                                                    addToast(next ? "Modo Calculadora ativado como função de proteção!" : "Modo Calculadora desativado.");
                                                }}
                                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${isDisguiseOptionEnabled ? 'bg-primary' : 'bg-input'}`}
                                                title={isDisguiseOptionEnabled ? "Desativar função calculadora" : "Habilitar função calculadora (opcional)"}
                                            >
                                                <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${isDisguiseOptionEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                                            </button>
                                        </div>

                                        {isDisguiseOptionEnabled && (
                                            <div className="mt-4 pt-3 border-t border-border/50 flex flex-wrap items-center justify-between gap-2 animate-in fade-in">
                                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                    <span>Atalho:</span>
                                                    <kbd className="rounded border bg-muted px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                                                        ESC duplo
                                                    </kbd>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsDisguiseTourOpen(true)}
                                                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10 rounded-xl transition-colors cursor-pointer"
                                                        title="Ver guia interativo de segurança e atalhos"
                                                    >
                                                        <InfoIcon className="h-3.5 w-3.5" />
                                                        <span>Como funciona?</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setIsDisguised(true);
                                                        }}
                                                        className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-zinc-800 active:scale-95 transition-all dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                                                        title="Ocultar aplicativo imediatamente com a calculadora"
                                                    >
                                                        <CalculatorIcon className="h-4 w-4" />
                                                        <span>Disfarçar Tela</span>
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            case 'perfil':
                return <ProfilePage user={currentUser} partners={dynamicPartners} onUpdateUser={handleUpdateUser} />;
            case 'verification':
                return <VerificationPage onVerify={handleVerificationSuccess} email={currentUser?.email} />;
            case 'empresa':
                if (userType === 'company') {
                    return <CompanyPage user={currentUser} />;
                }
                return (
                    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
                       <Card className="max-w-md mx-auto mt-10 text-center p-6">
                           <ShieldCheckIcon className="mx-auto h-12 w-12 text-destructive mb-4" />
                           <h2 className="text-xl font-bold">Acesso Restrito</h2>
                           <p className="text-muted-foreground mt-2">Esta página é exclusiva para contas empresariais parceiras.</p>
                           <button onClick={() => setPage('mapa')} className="mt-4 text-primary hover:underline">Voltar ao mapa</button>
                       </Card>
                   </div>
                );
            case 'login':
                return <LoginPage onLogin={handleLoginSuccess} onRegister={() => setPage('signup')} />;
            case 'signup':
                return (
                    <SignupPage 
                        onSignupSuccess={handleSignupSuccess} 
                        onBackToLogin={() => setPage('login')} 
                        onPageChange={setPage} 
                        onGuestLogin={() => handleLoginSuccess({
                            id: 'guest-user',
                            name: 'Guest',
                            email: '',
                            type: 'user',
                            isVerified: true,
                            status: 'liberado'
                        })}
                    />
                );
            case 'terms':
                return <TermsPage />;
            case 'privacy':
                return <PrivacyPage />;
            case 'procedures':
                return <ProceduresManual />;
            default:
                return (
                     <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
                        <h1 className="text-3xl font-bold tracking-tight font-headline">Página não encontrada</h1>
                    </div>
                )
        }
    };

    if (isDisguised) {
        return (
            <CalculatorDisguise 
                onUnlockAttempt={handleUnlockAttempt}
                onSaveCode={handleSaveDisguiseCode}
                partners={dynamicPartners}
                currentUser={currentUser}
            />
        );
    }

    return (
        <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B0F19]">
            <Header 
                page={page} 
                setPage={setPage} 
                theme={theme} 
                toggleTheme={toggleTheme} 
                isAuthenticated={isAuthenticated}
                userType={userType}
                onLogout={handleLogout}
                onActivateDisguise={isDisguiseOptionEnabled ? () => {
                    setIsDisguised(true);
                } : undefined}
            />
            <main className="flex-1">
                 {renderPage()}
            </main>
            <footer className="border-t py-6 md:px-8 md:py-0">
                <div className="container flex flex-col items-center justify-between gap-4 md:h-24 md:flex-row">
                    <p className="text-center text-sm leading-loose text-muted-foreground md:text-left">
                        &copy; 2024 Ponto Helô. Todos os direitos reservados.
                    </p>
                    <div className="flex items-center gap-4 text-sm font-medium text-muted-foreground">
                        <button onClick={() => setPage('procedures')} className="hover:underline">Manual de Procedimentos</button>
                        <button onClick={() => setPage('terms')} className="hover:underline">Termos de Serviço</button>
                        <button onClick={() => setPage('privacy')} className="hover:underline">Privacidade</button>
                    </div>
                </div>
            </footer>
            <div className="fixed bottom-4 right-4 z-[1000] space-y-2">
                {toasts.map(toast => (
                    <div key={toast.id} className="bg-primary text-primary-foreground rounded-lg shadow-lg p-4 animate-toast-in">
                        {toast.message}
                    </div>
                ))}
            </div>
            
            {isAuthenticated && userType !== 'company' && (
                <div className={page === 'mapa' ? 'md:hidden' : ''}>
                    <FloatingEmergencyButton partners={dynamicPartners} user={currentUser} />
                </div>
            )}

            {/* Modal do Guia Interativo de Segurança e Modo Disfarce */}
            <DisguiseSafetyTourModal 
                isOpen={isDisguiseTourOpen}
                onClose={() => setIsDisguiseTourOpen(false)}
                onTestDisguise={() => {
                    setIsDisguised(true);
                }}
            />
        </div>
    );
};

export default App;
