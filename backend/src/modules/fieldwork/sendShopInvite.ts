import type { Clock } from "../../shared/clock.js";
import type { EmailSender } from "../passwordReset/ports.js";
import { maskEmail } from "../passwordReset/recovery.js";
import { FieldworkRejectedError } from "./fieldworkError.js";
import { newInviteCode, RESEND_COOLDOWN_MS, SHOP_INVITE_TTL_MS, shopInviteEmail } from "./invite.js";
import type { FieldworkStore } from "./ports.js";

const CODE_ATTEMPTS = 3;

export type InviteSent = { code: string; email: string };

/**
 * Logo depois de registrar a visita, manda para o e-mail do comércio o código
 * de convite e os passos: criar a conta, confirmar o e-mail e fazer a formação.
 * Só quem registrou (ou um admin) envia; o mesmo código vale no reenvio.
 */
export class SendShopInvite {
  constructor(
    private readonly store: FieldworkStore,
    private readonly mailer: EmailSender,
    private readonly clock: Clock,
    private readonly appUrl: string,
    private readonly random?: (max: number) => number,
  ) {}

  async execute(uid: string, shopId: string): Promise<InviteSent> {
    if (!(await this.store.isFieldTeam(uid))) throw new FieldworkRejectedError("not_field_team");
    const shop = await this.store.shop(shopId);
    if (!shop) throw new FieldworkRejectedError("shop_not_found");
    if (shop.createdBy !== uid && !(await this.store.isAdmin(uid))) throw new FieldworkRejectedError("not_author");
    if (shop.status === "rejected") throw new FieldworkRejectedError("rejected");
    if (shop.pointUid) throw new FieldworkRejectedError("already_joined");
    if (!shop.shopEmail) throw new FieldworkRejectedError("no_email");
    if (!this.mailer.configured) throw new FieldworkRejectedError("not_configured");
    const now = this.clock.now();
    if (shop.inviteEmailSentAt !== null && now - shop.inviteEmailSentAt < RESEND_COOLDOWN_MS) throw new FieldworkRejectedError("too_soon");

    // Código vencido ou já usado não serve para ninguém: sai um novo no lugar.
    const reusable = shop.inviteCode !== null && (await this.store.inviteUsable(shop.inviteCode, now));
    const code = reusable ? shop.inviteCode! : await this.newInvite(shop, uid, now);
    try {
      await this.mailer.send(shopInviteEmail(shop.shopEmail, shop.shopName, code, this.appUrl));
    } catch {
      throw new FieldworkRejectedError("send_failed");
    }
    await this.store.markInviteSent(shop.id, code, now);
    return { code, email: maskEmail(shop.shopEmail) };
  }

  private async newInvite(shop: Parameters<FieldworkStore["createInvite"]>[1], uid: string, now: number): Promise<string> {
    for (let i = 0; i < CODE_ATTEMPTS; i++) {
      const code = newInviteCode(this.random);
      if (await this.store.createInvite(code, shop, uid, now + SHOP_INVITE_TTL_MS)) return code;
    }
    throw new Error("Sem código de convite livre");
  }
}
