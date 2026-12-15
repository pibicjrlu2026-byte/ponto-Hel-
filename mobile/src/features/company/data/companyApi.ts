import { apiRequest } from "@/shared/api/client";
import type { Company } from "@/features/research/domain/companies";

export type CompanyPage = { items: Company[]; page: number; limit: number; total: number; pages: number; counts?: { all: number; pending: number; liberado: number; bloqueado: number } };
type CompanyPageDTO = Omit<CompanyPage, "items"> & { items: (Omit<Company, "createdAt"> & { createdAt: string | null })[] };
const BASE = "/api/admin/training/publish";

export const companyApi = {
  async list(page = 1, limit = 20, status?: Company["status"]): Promise<CompanyPage> {
    const params = new URLSearchParams({ action: "companies", page: String(page), limit: String(limit) });
    if (status) params.set("status", status);
    const result = await apiRequest<CompanyPageDTO>(`${BASE}?${params}`, { auth: true });
    return { ...result, items: result.items.map((item) => ({ ...item, createdAt: item.createdAt ? new Date(item.createdAt) : null })) };
  },
  async createRemote(input: { ownerUid: string; name: string; cnpj?: string; activity: string; address: { postalCode: string; street: string; number: string; district: string; city: string; state: string }; phone: string; hours: string; employeeCountRange?: "1" | "2a5" | "6mais"; coordinates?: { lat: number; lng: number } }): Promise<void> {
    await apiRequest(`${BASE}?action=company-create`, { method: "POST", auth: true, body: input });
  },
};
