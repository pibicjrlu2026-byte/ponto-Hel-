/**
 * Web app (iPhone pelo Safari): sem push do FCM. Alertas recebidos aparecem
 * com o app aberto, pela tela de alertas; nada de token de aparelho.
 */
export async function registerForPush(_profile?: { role: string } | null): Promise<boolean> {
  return false;
}

export async function unregisterPush(): Promise<void> {}
