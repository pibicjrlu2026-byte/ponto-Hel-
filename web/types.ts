
export interface PartnerCompany {
    /** UUID do perfil da empresa (sempre string; antes misturava número e texto). */
    id: string;
    name: string;
    address: string;
    lat: number;
    lng: number;
    safeWord?: string;
}

export interface Review {
    id: number;
    userName: string;
    rating: number; // 1-5
    comment: string;
    date: string;
}

export interface GeocodeLocation {
  lat: number;
  lng: number;
  address: string;
}

export interface User {
    id: string;
    name: string;
    email: string;
    // A senha fica só no Supabase Auth; o app nunca guarda hash de senha (issue #50).
    isVerified: boolean;
    status: 'pending' | 'liberado' | 'bloqueado';
    avatarUrl?: string;
    createdAt: string;
    trustedContactName?: string;
    trustedContactPhone?: string;
}

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    type: 'user' | 'company';
    isVerified: boolean;
    status: 'pending' | 'liberado' | 'bloqueado';
    avatarUrl?: string;
    trustedContactName?: string;
    trustedContactPhone?: string;
    companyDetails?: CompanyDetails;
}

/** Dados da empresa parceira (tabela public.companies + nome do perfil). */
export interface CompanyDetails {
    name: string;
    cnpj?: string;
    activity?: string;
    phone?: string;
    address?: string;
    lat?: number;
    lng?: number;
    safeWord?: string;
}
