
export interface PartnerCompany {
    id: string | number;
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
    passwordHash: string;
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
    companyDetails?: any;
}
