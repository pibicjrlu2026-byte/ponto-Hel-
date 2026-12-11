/** Canais de notificação são do Android; no web app não há o que configurar. */
export async function receivesAlerts(): Promise<boolean> {
  return false;
}
export async function syncAlertChannels(_role?: string | null): Promise<void> {}
export async function markAlertReceiver(): Promise<void> {}
export async function forgetAlertReceiver(): Promise<void> {}
