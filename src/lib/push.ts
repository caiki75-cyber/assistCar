/**
 * Envio de notificações push pelo serviço da Expo.
 *
 * O conteúdo passa por servidores externos (Expo, Apple e Google):
 * não inclua endereço, telefone ou nome de pessoas.
 */

import { prisma } from "@/src/lib/prisma";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Limite de mensagens por requisição na API da Expo. */
const BATCH_SIZE = 100;

export const EXPO_TOKEN_REGEX = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/;

export interface PushMessage {
  userId: string;
  title: string;
  body: string;
  /** Dados para o app abrir a tela certa ao tocar na notificação. */
  data: { type: string; orderId: string };
}

interface ExpoTicket {
  status: "ok" | "error";
  message?: string;
  details?: { error?: string };
}

/** Envia as notificações a todos os aparelhos de cada usuário. */
export async function sendPush(messages: PushMessage[]): Promise<void> {
  if (messages.length === 0) return;

  const devices = await prisma.pushToken.findMany({
    where: { userId: { in: messages.map((m) => m.userId) } },
  });

  const payload = messages.flatMap((m) =>
    devices
      .filter((d) => d.userId === m.userId)
      .map((d) => ({
        to: d.token,
        title: m.title,
        body: m.body,
        data: m.data,
        sound: "default",
        priority: "high",
        channelId: "default",
      }))
  );

  // Necessário apenas se a "segurança reforçada" estiver ativa na conta Expo
  const accessToken = process.env.EXPO_ACCESS_TOKEN;

  for (let i = 0; i < payload.length; i += BATCH_SIZE) {
    const batch = payload.slice(i, i + BATCH_SIZE);
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`Expo respondeu ${response.status}`);
    }

    const { data } = (await response.json()) as { data: ExpoTicket[] };

    // Aparelhos que desinstalaram o app são removidos
    const invalid = batch
      .filter((_, index) => data[index]?.details?.error === "DeviceNotRegistered")
      .map((message) => message.to);
    if (invalid.length > 0) {
      await prisma.pushToken.deleteMany({ where: { token: { in: invalid } } });
    }

    for (const ticket of data) {
      if (ticket.status === "error") console.error("[push]", ticket.details?.error ?? ticket.message);
    }
  }
}
