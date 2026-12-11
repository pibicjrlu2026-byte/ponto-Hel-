import type { Clock } from "../../shared/clock.js";
import { FieldworkRejectedError } from "./fieldworkError.js";
import type { AccountState, FieldworkStore, MappedShopRecord } from "./ports.js";
import { PUBLIC_STAGE_LABEL, publicStage, shopStage, STAGE_LABEL, type PublicStage, type ShopStage } from "./stage.js";

const MAX_SHOPS = 200;

export type ShopStageView = { id: string; stage: ShopStage; label: string; inviteEmailSentAt: string | null };
export type PreparingShop = { name: string; neighborhood: string | null; stage: PublicStage; label: string };

async function withStages(store: FieldworkStore, shops: MappedShopRecord[], now: number) {
  const empty: AccountState = { emailVerified: false, point: null };
  return Promise.all(
    shops.map(async (shop) => {
      const account = shop.pointUid ? await store.accountState(shop.pointUid) : empty;
      const stage = shopStage({ visitStatus: shop.status, inviteEmailSentAt: shop.inviteEmailSentAt, pointUid: shop.pointUid, ...account }, now);
      return { shop, stage };
    }),
  );
}

/** Para a equipe de campo: a etapa de cada comércio mapeado. */
export class ListShopStages {
  constructor(
    private readonly store: FieldworkStore,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string): Promise<ShopStageView[]> {
    if (!(await this.store.isFieldTeam(uid))) throw new FieldworkRejectedError("not_field_team");
    const rows = await withStages(this.store, await this.store.shops(MAX_SHOPS), this.clock.now());
    return rows.map(({ shop, stage }) => ({
      id: shop.id,
      stage,
      label: STAGE_LABEL[stage],
      inviteEmailSentAt: shop.inviteEmailSentAt === null ? null : new Date(shop.inviteEmailSentAt).toISOString(),
    }));
  }
}

/**
 * Para quem usa o app (sem login): comércios a caminho do mapa, só com nome,
 * bairro e etapa. Sem endereço nem posição até a equipe aprovar.
 */
export class ListPreparingShops {
  constructor(
    private readonly store: FieldworkStore,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<PreparingShop[]> {
    const shops = (await this.store.shops(MAX_SHOPS)).filter((s) => s.shopName);
    const rows = await withStages(this.store, shops, this.clock.now());
    const seen = new Set<string>();
    return rows.flatMap(({ shop, stage }) => {
      const pub = publicStage(stage);
      // Duas visitas ao mesmo comércio: mostra uma vez.
      const key = `${shop.shopName}|${shop.neighborhood ?? ""}`.toLowerCase();
      if (!pub || !shop.shopName || seen.has(key)) return [];
      seen.add(key);
      return [{ name: shop.shopName, neighborhood: shop.neighborhood, stage: pub, label: PUBLIC_STAGE_LABEL[pub] }];
    });
  }
}
