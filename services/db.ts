import { supabase, isSupabaseConfigured } from './supabaseClient';
import { AuthUser, PartnerCompany } from '../types';
import { PARTNER_COMPANIES } from '../constants';

export interface CompanyAlert {
    id: string;
    companyId: string;
    message: string;
    timestamp: string;
    read: boolean;
    status: 'aguardando' | 'em atendimento' | 'finalizado';
}

export interface AttendanceOutcome {
    id: string;
    companyId: string;
    alertId: string;
    outcomeType: 'vitima_segura' | 'policia_acionada' | 'falso_alarme' | 'outro';
    notes?: string;
    timestamp: string;
}

// Generate valid UUIDs v4 compatible with both Supabase and local storage
function generateUUID(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

// Helper to execute Supabase calls with a strict timeout to prevent hangs when network/host fails
async function withTimeout<T = any>(promise: PromiseLike<T> | any, timeoutMs = 3500): Promise<T> {
    return Promise.race([
        Promise.resolve(promise),
        new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error('Supabase request timeout')), timeoutMs)
        )
    ]);
}

// Local Storage Keys
const STORAGE_USERS_KEY = 'pontohelo_users_db';
const STORAGE_COMPANIES_KEY = 'pontohelo_companies_db';
const STORAGE_ALERTS_KEY = 'pontohelo_alerts_db';
const STORAGE_OUTCOMES_KEY = 'pontohelo_outcomes_db';
const STORAGE_CURRENT_USER_KEY = 'pontohelo_current_user';

// Seed default demo accounts
function getInitialUsers(): any[] {
    return [
        {
            id: '11111111-1111-4111-8111-111111111111',
            name: 'Alex Silva',
            email: 'alex.silva@email.com',
            password: 'password123',
            userType: 'user',
            isVerified: true,
            status: 'liberado',
            trustedContactName: 'Maria Silva (Mãe)',
            trustedContactPhone: '(82) 99999-1234',
            createdAt: new Date().toISOString()
        },
        {
            id: '22222222-2222-4222-8222-222222222222',
            name: 'Verus Apoio',
            email: 'contato@verus.com',
            password: 'password123',
            userType: 'company',
            isVerified: true,
            status: 'liberado',
            companyDetails: {
                name: 'Verus',
                cnpj: '12.345.678/0001-90',
                activity: 'Segurança e Apoio',
                phone: '(82) 98888-1111',
                address: 'R. Rosa Cruz, Nº 22 - Santos Dumont, Maceió',
                lat: -9.5630852,
                lng: -35.7844377,
                safeWord: 'GIRASSOL100'
            },
            createdAt: new Date().toISOString()
        },
        {
            id: '33333333-3333-4333-8333-333333333333',
            name: 'Central Ponto Helô',
            email: 'admin@pontohelo.com',
            password: 'password123',
            userType: 'company',
            isVerified: true,
            status: 'liberado',
            companyDetails: {
                name: 'Ponto Helô Central',
                cnpj: '99.888.777/0001-66',
                activity: 'Central de Acolhimento Comunitário',
                phone: '(82) 97777-2222',
                address: 'Av. Fernandes Lima, 1000 - Farol, Maceió',
                lat: -9.5588060,
                lng: -35.7842338,
                safeWord: 'VIOLETA500'
            },
            createdAt: new Date().toISOString()
        }
    ];
}

function loadLocalUsers(): any[] {
    try {
        const data = localStorage.getItem(STORAGE_USERS_KEY);
        if (!data) {
            const initial = getInitialUsers();
            localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(initial));
            return initial;
        }
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? parsed : getInitialUsers();
    } catch {
        return getInitialUsers();
    }
}

function saveLocalUsers(users: any[]) {
    try {
        localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
    } catch (e) {
        console.warn("Aviso ao salvar usuários locais:", e);
    }
}

function loadLocalAlerts(): CompanyAlert[] {
    try {
        const data = localStorage.getItem(STORAGE_ALERTS_KEY);
        return data ? JSON.parse(data) : [];
    } catch {
        return [];
    }
}

function saveLocalAlerts(alerts: CompanyAlert[]) {
    try {
        localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(alerts));
    } catch (e) {
        console.warn("Aviso ao salvar alertas locais:", e);
    }
}

function loadLocalOutcomes(): AttendanceOutcome[] {
    try {
        const data = localStorage.getItem(STORAGE_OUTCOMES_KEY);
        return data ? JSON.parse(data) : [];
    } catch {
        return [];
    }
}

function saveLocalOutcomes(outcomes: AttendanceOutcome[]) {
    try {
        localStorage.setItem(STORAGE_OUTCOMES_KEY, JSON.stringify(outcomes));
    } catch (e) {
        console.warn("Aviso ao salvar desfechos locais:", e);
    }
}

export const ProvisionalDB = {
    generateSafeWord() {
        const words = ['GIRASSOL', 'ORQUIDEA', 'TULIPA', 'JASMIM', 'VIOLETA', 'LAVANDA', 'CAMOMILA', 'AMETISTA', 'ESMERALDA', 'SAFIRA'];
        const randomNum = Math.floor(100 + Math.random() * 900);
        const randomWord = words[Math.floor(Math.random() * words.length)];
        return `${randomWord}${randomNum}`;
    },

    async signUp(email: string, password: string, userData: any, companyData?: any): Promise<AuthUser> {
        const normalizedEmail = (email || '').trim().toLowerCase();
        if (!normalizedEmail || !normalizedEmail.includes('@')) {
            throw new Error("Por favor, insira um e-mail válido.");
        }
        if (!password || password.length < 6) {
            throw new Error("A senha deve ter no mínimo 6 caracteres.");
        }

        // Check if already registered in local store
        const existingUsers = loadLocalUsers();
        const existingUser = existingUsers.find(u => u.email.toLowerCase() === normalizedEmail);
        if (existingUser) {
            throw new Error("Este e-mail já está cadastrado. Por favor, faça login.");
        }

        const newUserId = generateUUID();
        const userType: 'user' | 'company' = userData.userType || (companyData ? 'company' : 'user');

        let createdUser: AuthUser = {
            id: newUserId,
            name: userData.name || (userType === 'company' ? companyData?.name : 'Novo Usuário'),
            email: normalizedEmail,
            type: userType,
            isVerified: false,
            status: 'pending',
            trustedContactName: userData.trustedContactName || '',
            trustedContactPhone: userData.trustedContactPhone || '',
        };

        if (userType === 'company' && companyData) {
            (createdUser as any).companyDetails = {
                name: companyData.name || userData.name,
                cnpj: companyData.cnpj,
                activity: companyData.activity,
                phone: companyData.phone,
                address: companyData.address,
                lat: companyData.lat,
                lng: companyData.lng,
                safeWord: companyData.safeWord || this.generateSafeWord()
            };
        }

        // Try Supabase if configured (with timeout, resilient to network failures)
        if (isSupabaseConfigured) {
            try {
                const signUpPromise = supabase.auth.signUp({
                    email: normalizedEmail,
                    password: password,
                    options: {
                        data: {
                            name: createdUser.name,
                            user_type: userType
                        }
                    }
                });
                const { data, error } = await withTimeout(signUpPromise, 3500);

                if (error) {
                    console.warn("[Supabase] Aviso no cadastro remoto:", error.message || error);
                } else if (data?.user?.id) {
                    createdUser.id = data.user.id;

                    // Tenta gravar profile e company no Supabase se houver permissão
                    try {
                        await supabase.from('profiles').insert([{
                            id: data.user.id,
                            name: createdUser.name,
                            user_type: userType,
                            status: 'pending',
                            trusted_contact_name: userData.trustedContactName || null,
                            trusted_contact_phone: userData.trustedContactPhone || null
                        }]);

                        if (userType === 'company' && companyData) {
                            await supabase.from('companies').insert([{
                                id: data.user.id,
                                cnpj: companyData.cnpj,
                                activity: companyData.activity,
                                phone: companyData.phone,
                                address: companyData.address,
                                lat: companyData.lat,
                                lng: companyData.lng,
                                safe_word_hash: companyData.safeWord || this.generateSafeWord()
                            }]);
                        }
                    } catch (insErr) {
                        console.info("[Supabase] Inserção de perfil será sincronizada após confirmação:", insErr);
                    }
                }
            } catch (supErr: any) {
                console.warn("[Supabase] Conexão remota indisponível, garantindo cadastro local:", supErr?.message || supErr);
            }
        }

        // Store in local storage for instantaneous, reliable access
        const fullLocalRecord = {
            ...createdUser,
            password: password,
            createdAt: new Date().toISOString()
        };
        existingUsers.push(fullLocalRecord);
        saveLocalUsers(existingUsers);

        // Store active session
        try {
            localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(createdUser));
        } catch {}

        return createdUser;
    },

    async signIn(email: string, password: string): Promise<{ user: any; profile: any; authUser: AuthUser }> {
        const normalizedEmail = (email || '').trim().toLowerCase();
        if (!normalizedEmail) {
            throw new Error("Por favor, digite seu e-mail.");
        }
        if (!password) {
            throw new Error("Por favor, digite sua senha.");
        }

        // 1. Try Supabase Auth if configured
        if (isSupabaseConfigured) {
            try {
                const signInPromise = supabase.auth.signInWithPassword({
                    email: normalizedEmail,
                    password: password
                });
                const { data, error } = await withTimeout(signInPromise, 3500);

                if (!error && data?.user) {
                    let profile: any = null;
                    try {
                        const { data: prof } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
                        profile = prof;
                    } catch {}

                    const authUser: AuthUser = {
                        id: data.user.id,
                        name: profile?.name || (data.user.user_metadata as any)?.name || normalizedEmail.split('@')[0],
                        email: normalizedEmail,
                        type: profile?.user_type || (data.user.user_metadata as any)?.user_type || 'user',
                        isVerified: Boolean(data.user.email_confirmed_at || profile?.status === 'liberado'),
                        status: profile?.status || 'liberado',
                        avatarUrl: profile?.avatar_url,
                        trustedContactName: profile?.trusted_contact_name || profile?.trustedContactName,
                        trustedContactPhone: profile?.trusted_contact_phone || profile?.trustedContactPhone
                    };

                    try {
                        localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(authUser));
                    } catch {}

                    return { user: data.user, profile: profile || authUser, authUser };
                }
            } catch (supErr: any) {
                console.info("[Supabase] Falha ou timeout na autenticação remota. Tentando autenticação local resiliente...", supErr?.message || supErr);
            }
        }

        // 2. Local Fallback & Seeded Demo Users
        const localUsers = loadLocalUsers();
        const localUser = localUsers.find(u => u.email.toLowerCase() === normalizedEmail);

        if (localUser) {
            // For demo users, allow '123456' or 'password123' or exact password match
            const isPasswordMatch = localUser.password === password || 
                                   (localUser.email.includes('alex.silva') && (password === '123456' || password === 'password123')) ||
                                   (localUser.email.includes('contato@verus') && (password === '123456' || password === 'password123')) ||
                                   (localUser.email.includes('admin@pontohelo') && (password === '123456' || password === 'password123'));

            if (!isPasswordMatch) {
                throw new Error("Senha incorreta. Por favor, tente novamente.");
            }

            const authUser: AuthUser = {
                id: localUser.id,
                name: localUser.name,
                email: localUser.email,
                type: localUser.userType || localUser.type || 'user',
                isVerified: localUser.isVerified ?? true,
                status: localUser.status || 'liberado',
                avatarUrl: localUser.avatarUrl,
                trustedContactName: localUser.trustedContactName,
                trustedContactPhone: localUser.trustedContactPhone,
                companyDetails: localUser.companyDetails
            };

            try {
                localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(authUser));
            } catch {}

            return {
                user: { id: localUser.id, email: localUser.email },
                profile: localUser,
                authUser
            };
        }

        throw new Error("E-mail não encontrado ou credenciais incorretas.");
    },

    async signOut() {
        if (isSupabaseConfigured) {
            try {
                await withTimeout(supabase.auth.signOut(), 2000);
            } catch (e: any) {
                console.warn("Aviso ao deslogar do Supabase:", e?.message || e);
            }
        }
        try {
            localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
        } catch {}
    },

    async getCurrentSession(): Promise<AuthUser | null> {
        // Try Supabase session first
        if (isSupabaseConfigured) {
            try {
                const { data } = await withTimeout(supabase.auth.getSession(), 2500);
                if (data?.session?.user) {
                    const u = data.session.user;
                    const profile = await this.getAccountById(u.id);
                    const authUser: AuthUser = {
                        id: u.id,
                        name: profile?.name || (u.user_metadata as any)?.name || u.email?.split('@')[0] || 'Usuário',
                        email: u.email || '',
                        type: profile?.user_type || profile?.type || (u.user_metadata as any)?.user_type || 'user',
                        isVerified: Boolean(u.email_confirmed_at || profile?.status === 'liberado'),
                        status: profile?.status || 'liberado',
                        avatarUrl: profile?.avatarUrl || profile?.avatar_url,
                        trustedContactName: profile?.trustedContactName || profile?.trusted_contact_name,
                        trustedContactPhone: profile?.trustedContactPhone || profile?.trusted_contact_phone,
                        companyDetails: profile?.companyDetails
                    };
                    return authUser;
                }
            } catch (e) {
                console.info("[Session] Supabase indisponível no momento, verificando sessão local.");
            }
        }

        // Try local storage session
        try {
            const saved = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed?.id && parsed?.email) {
                    return parsed as AuthUser;
                }
            }
        } catch {}

        return null;
    },

    async verifyUserEmail(email: string, code: string): Promise<boolean> {
        const normalizedEmail = (email || '').trim().toLowerCase();

        // 1. Try Supabase verifyOtp
        if (isSupabaseConfigured) {
            try {
                const { error } = await withTimeout(
                    supabase.auth.verifyOtp({
                        email: normalizedEmail,
                        token: code,
                        type: 'signup'
                    }),
                    3000
                );
                if (!error) {
                    console.info("[Supabase] E-mail verificado com sucesso no servidor.");
                }
            } catch (e) {
                console.warn("[Supabase] Aviso na verificação remota:", e);
            }
        }

        // 2. Always update local storage user
        const localUsers = loadLocalUsers();
        const user = localUsers.find(u => u.email.toLowerCase() === normalizedEmail);
        if (user) {
            user.isVerified = true;
            user.status = 'liberado';
            saveLocalUsers(localUsers);
        }

        // Update current session
        try {
            const currentSession = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
            if (currentSession) {
                const parsed = JSON.parse(currentSession);
                if (parsed.email?.toLowerCase() === normalizedEmail) {
                    parsed.isVerified = true;
                    parsed.status = 'liberado';
                    localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(parsed));
                }
            }
        } catch {}

        return true;
    },

    async resetPasswordForEmail(email: string) {
        const normalizedEmail = (email || '').trim().toLowerCase();
        if (isSupabaseConfigured) {
            try {
                await withTimeout(supabase.auth.resetPasswordForEmail(normalizedEmail), 3000);
                return;
            } catch (e) {
                console.warn("[Supabase] Aviso ao enviar reset:", e);
            }
        }

        const localUsers = loadLocalUsers();
        const user = localUsers.find(u => u.email.toLowerCase() === normalizedEmail);
        if (!user) {
            throw new Error("Nenhuma conta encontrada com este e-mail.");
        }
    },

    async getAccountById(id: string) {
        if (!id) return null;

        // Try Supabase
        if (isSupabaseConfigured) {
            try {
                const { data: profile, error } = await withTimeout(
                    supabase.from('profiles').select('*').eq('id', id).single(),
                    2500
                );

                if (!error && profile) {
                    const normalizedProfile = {
                        ...profile,
                        trustedContactName: profile.trusted_contact_name || profile.trustedContactName || '',
                        trustedContactPhone: profile.trusted_contact_phone || profile.trustedContactPhone || ''
                    };

                    if (profile.user_type === 'company') {
                        const { data: company } = await supabase.from('companies').select('*').eq('id', id).single();
                        if (company) {
                            return {
                                ...normalizedProfile,
                                companyDetails: {
                                    name: profile.name,
                                    cnpj: company.cnpj,
                                    activity: company.activity,
                                    phone: company.phone,
                                    address: company.address,
                                    lat: company.lat,
                                    lng: company.lng,
                                    safeWord: company.safe_word_hash
                                }
                            };
                        }
                    }
                    return normalizedProfile;
                }
            } catch (e: any) {
                console.info("Aviso em getAccountById no Supabase:", e?.message || e);
            }
        }

        // Local Storage fallback
        const localUsers = loadLocalUsers();
        const local = localUsers.find(u => u.id === id);
        return local || null;
    },

    async getState() {
        let dbUsers: any[] = [];
        let companyAlerts: CompanyAlert[] = [];
        let attendanceOutcomes: AttendanceOutcome[] = [];

        // 1. Supabase attempt
        if (isSupabaseConfigured) {
            try {
                const { data, error } = await withTimeout(
                    supabase.from('map_companies').select('*'),
                    2500
                );
                if (!error && data && data.length > 0) {
                    dbUsers = data.map((c: any) => ({
                        id: c.id,
                        name: c.name,
                        email: '',
                        isVerified: true,
                        status: 'liberado',
                        userType: 'company',
                        companyDetails: {
                            name: c.name,
                            activity: c.activity,
                            phone: c.phone,
                            address: c.address,
                            lat: c.lat,
                            lng: c.lng
                        }
                    }));
                }
            } catch (e) {
                console.info("Supabase map_companies offline, usando dados locais.");
            }
        }

        // 2. Incorporate default PARTNER_COMPANIES if list is empty
        if (dbUsers.length === 0) {
            dbUsers = PARTNER_COMPANIES.map(p => ({
                id: String(p.id),
                name: p.name,
                email: '',
                isVerified: true,
                status: 'liberado',
                userType: 'company',
                companyDetails: {
                    name: p.name,
                    activity: 'Ponto de Apoio Seguro',
                    phone: '(82) 3333-0000',
                    address: p.address,
                    lat: p.lat,
                    lng: p.lng
                }
            }));
        }

        // 3. Merge locally created companies so they immediately show on the map!
        const localUsers = loadLocalUsers();
        for (const lu of localUsers) {
            if (lu.userType === 'company' && lu.companyDetails) {
                const exists = dbUsers.some(u => u.id === lu.id || u.companyDetails?.cnpj === lu.companyDetails.cnpj);
                if (!exists) {
                    dbUsers.push({
                        id: lu.id,
                        name: lu.name,
                        email: lu.email,
                        isVerified: lu.isVerified ?? true,
                        status: lu.status || 'liberado',
                        userType: 'company',
                        companyDetails: lu.companyDetails
                    });
                }
            }
        }

        // 4. Load alerts & outcomes
        companyAlerts = loadLocalAlerts();
        attendanceOutcomes = loadLocalOutcomes();

        return {
            users: dbUsers,
            companyAlerts,
            attendanceOutcomes
        };
    },

    async saveAccount(acc: any) {
        if (!acc?.id) return;

        // Update local users
        const localUsers = loadLocalUsers();
        const idx = localUsers.findIndex(u => u.id === acc.id);
        if (idx !== -1) {
            localUsers[idx] = { ...localUsers[idx], ...acc };
            saveLocalUsers(localUsers);
        }

        // Update session if it matches
        try {
            const currentSession = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
            if (currentSession) {
                const parsed = JSON.parse(currentSession);
                if (parsed.id === acc.id) {
                    localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify({ ...parsed, ...acc }));
                }
            }
        } catch {}

        // Update Supabase if available
        if (isSupabaseConfigured) {
            try {
                const updatePayload: any = {
                    name: acc.name,
                    avatar_url: acc.avatarUrl || acc.avatar_url
                };
                if (acc.trustedContactName !== undefined) {
                    updatePayload.trusted_contact_name = acc.trustedContactName;
                }
                if (acc.trustedContactPhone !== undefined) {
                    updatePayload.trusted_contact_phone = acc.trustedContactPhone;
                }
                if (acc.status !== undefined) {
                    updatePayload.status = acc.status;
                }
                await withTimeout(
                    supabase.from('profiles').update(updatePayload).eq('id', acc.id),
                    2500
                );
            } catch (e: any) {
                console.info("Aviso em saveAccount no Supabase:", e?.message || e);
            }
        }
    },

    async updateAccountPassword(email: string, newHash: string, plain: string) {
        const localUsers = loadLocalUsers();
        const user = localUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (user) {
            user.password = plain;
            saveLocalUsers(localUsers);
        }

        if (isSupabaseConfigured) {
            try {
                await withTimeout(supabase.auth.updateUser({ password: plain }), 2500);
            } catch (e: any) {
                console.warn("Aviso em updateAccountPassword no Supabase:", e?.message || e);
            }
        }
    },

    async getCompanyAlerts(companyId: string): Promise<CompanyAlert[]> {
        // First try local store
        const allLocal = loadLocalAlerts();
        const filteredLocal = allLocal.filter(a => a.companyId === String(companyId));

        if (isSupabaseConfigured) {
            try {
                const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId);
                if (isUUID) {
                    const { data, error } = await withTimeout(
                        supabase
                            .from('company_alerts')
                            .select('*')
                            .eq('company_id', companyId)
                            .order('created_at', { ascending: true }),
                        2500
                    );
                    if (!error && data && data.length > 0) {
                        return data.map((a: any) => ({
                            id: a.id,
                            companyId: a.company_id,
                            message: a.message,
                            timestamp: a.created_at,
                            read: a.read ?? false,
                            status: a.status || 'aguardando'
                        }));
                    }
                }
            } catch (e: any) {
                console.info("Aviso em getCompanyAlerts:", e?.message || e);
            }
        }

        return filteredLocal;
    },

    async markAlertAsRead(alertId: string): Promise<void> {
        // Local
        const alerts = loadLocalAlerts();
        const target = alerts.find(a => a.id === alertId);
        if (target) {
            target.read = true;
            saveLocalAlerts(alerts);
        }

        if (isSupabaseConfigured) {
            try {
                const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(alertId);
                if (isUUID) {
                    await withTimeout(
                        supabase.from('company_alerts').update({ read: true }).eq('id', alertId),
                        2000
                    );
                }
            } catch (e: any) {
                console.info("Aviso em markAlertAsRead:", e?.message || e);
            }
        }
    },

    async updateAlertStatus(alertId: string, status: string): Promise<void> {
        // Local
        const alerts = loadLocalAlerts();
        const target = alerts.find(a => a.id === alertId);
        if (target) {
            target.status = status as any;
            saveLocalAlerts(alerts);
        }

        if (isSupabaseConfigured) {
            try {
                const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(alertId);
                if (isUUID) {
                    await withTimeout(
                        supabase.from('company_alerts').update({ status }).eq('id', alertId),
                        2000
                    );
                }
            } catch (e: any) {
                console.info("Aviso em updateAlertStatus:", e?.message || e);
            }
        }
    },

    async saveAttendanceOutcome(outcome: {
        companyId: string;
        alertId: string;
        outcomeType: 'vitima_segura' | 'policia_acionada' | 'falso_alarme' | 'outro';
        notes?: string;
    }): Promise<void> {
        // Local
        const outcomes = loadLocalOutcomes();
        const newRecord: AttendanceOutcome = {
            id: generateUUID(),
            companyId: String(outcome.companyId),
            alertId: String(outcome.alertId),
            outcomeType: outcome.outcomeType,
            notes: outcome.notes || '',
            timestamp: new Date().toISOString()
        };
        outcomes.push(newRecord);
        saveLocalOutcomes(outcomes);

        if (isSupabaseConfigured) {
            try {
                const isCompanyUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(outcome.companyId);
                const isAlertUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(outcome.alertId);
                if (isCompanyUUID && isAlertUUID) {
                    await withTimeout(
                        supabase.from('attendance_outcomes').insert([{
                            company_id: outcome.companyId,
                            alert_id: outcome.alertId,
                            outcome_type: outcome.outcomeType,
                            notes: outcome.notes || ''
                        }]),
                        2500
                    );
                }
            } catch (e: any) {
                console.info("Aviso em saveAttendanceOutcome:", e?.message || e);
            }
        }
    },

    async getAttendanceOutcomes(companyId: string): Promise<AttendanceOutcome[]> {
        const outcomes = loadLocalOutcomes();
        const filtered = outcomes.filter(o => o.companyId === String(companyId));

        if (isSupabaseConfigured) {
            try {
                const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId);
                if (isUUID) {
                    const { data, error } = await withTimeout(
                        supabase
                            .from('attendance_outcomes')
                            .select('*')
                            .eq('company_id', companyId)
                            .order('created_at', { ascending: false }),
                        2500
                    );
                    if (!error && data && data.length > 0) {
                        return data.map((o: any) => ({
                            id: o.id,
                            companyId: o.company_id,
                            alertId: o.alert_id,
                            outcomeType: o.outcome_type,
                            notes: o.notes,
                            timestamp: o.created_at
                        }));
                    }
                }
            } catch (e: any) {
                console.info("Aviso em getAttendanceOutcomes:", e?.message || e);
            }
        }

        return filtered;
    },

    async createCompanyAlert(companyId: string, message: string): Promise<void> {
        // Local
        const alerts = loadLocalAlerts();
        alerts.push({
            id: generateUUID(),
            companyId: String(companyId),
            message,
            timestamp: new Date().toISOString(),
            read: false,
            status: 'aguardando'
        });
        saveLocalAlerts(alerts);

        if (isSupabaseConfigured) {
            try {
                const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId);
                if (isUUID) {
                    await withTimeout(
                        supabase.from('company_alerts').insert([{
                            company_id: companyId,
                            message,
                            status: 'aguardando',
                            read: false
                        }]),
                        2500
                    );
                }
            } catch (e: any) {
                console.info("Aviso em createCompanyAlert:", e?.message || e);
            }
        }
    },

    async triggerTrustedContactAlert(victimId: string, lat?: number | null, lng?: number | null): Promise<void> {
        if (!isSupabaseConfigured) return;
        try {
            const { data: contacts, error: contactError } = await withTimeout(
                supabase
                    .from('trusted_contacts')
                    .select('contact_email')
                    .eq('user_id', victimId)
                    .eq('status', 'accepted'),
                2500
            );

            if (contactError || !contacts || contacts.length === 0) return;

            const alertsToInsert = contacts.map(c => ({
                victim_id: victimId,
                contact_email: c.contact_email,
                lat: lat ?? null,
                lng: lng ?? null
            }));

            await withTimeout(supabase.from('user_alerts').insert(alertsToInsert), 2500);
        } catch (e: any) {
            console.info("Aviso em triggerTrustedContactAlert:", e?.message || e);
        }
    },

    async setDisguiseCode(userId: string, code: string): Promise<boolean> {
        try {
            const response = await fetch('/api/set-disguise-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, code })
            });
            if (response.ok) {
                const data = await response.json();
                if (data.success === true) return true;
            }
        } catch (e: any) {
            console.info("Aviso em setDisguiseCode via API:", e?.message || e);
        }

        // Local fallback for disguise code
        try {
            localStorage.setItem(`disguise_code_${userId}`, code);
            return true;
        } catch {
            return false;
        }
    },

    async verifyDisguiseCode(userId: string, code: string): Promise<boolean> {
        try {
            const response = await fetch('/api/verify-disguise-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, code })
            });
            if (response.ok) {
                const data = await response.json();
                if (data.success === true) return true;
            }
        } catch (e: any) {
            console.info("Aviso em verifyDisguiseCode via API:", e?.message || e);
        }

        // Local fallback
        try {
            const localCode = localStorage.getItem(`disguise_code_${userId}`);
            return localCode === code;
        } catch {
            return false;
        }
    },

    async checkHasDisguiseCode(userId: string): Promise<boolean> {
        try {
            const response = await fetch(`/api/has-disguise-code/${userId}`);
            if (response.ok) {
                const data = await response.json();
                if (data.hasCode === true) return true;
            }
        } catch (e: any) {
            console.info("Aviso em checkHasDisguiseCode via API:", e?.message || e);
        }

        try {
            return Boolean(localStorage.getItem(`disguise_code_${userId}`));
        } catch {
            return false;
        }
    },

    async getPartnerSafeWord(partnerId: string | number): Promise<string | null> {
        try {
            const response = await fetch(`/api/partners/${partnerId}/safeword`);
            if (response.ok) {
                const data = await response.json();
                if (data.safeWord) return data.safeWord;
            }
        } catch (e: any) {
            console.info("Aviso ao buscar palavra segura do parceiro via API:", e?.message || e);
        }

        // Check local users/companies
        const localUsers = loadLocalUsers();
        const match = localUsers.find(u => u.id === String(partnerId) || (u.companyDetails && u.companyDetails.name === String(partnerId)));
        if (match?.companyDetails?.safeWord) {
            return match.companyDetails.safeWord;
        }

        const staticSafeWords: Record<string, string> = {
            "1": "AJUDA VERUS",
            "2": "TREINO FORTE",
            "3": "ESCOLA SEGURA"
        };
        return staticSafeWords[String(partnerId)] || "GIRASSOL123";
    }
};

export const triggerTrustedContactAlert = ProvisionalDB.triggerTrustedContactAlert;
