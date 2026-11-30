/**
 * Notificações dos eventos de um pedido.
 *
 * Todas são agendadas com `after`: rodam depois da resposta, e uma falha
 * no envio nunca quebra a ação do usuário.
 */

import { after } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { sendPush, type PushMessage } from "@/src/lib/push";
import { findProvidersToNotify } from "@/src/modules/provider/orders";
import { formatDistance } from "@/lib/geo";

function schedule(build: () => Promise<PushMessage[]>): void {
  after(async () => {
    try {
      await sendPush(await build());
    } catch (error) {
      console.error("[push] Falha ao notificar:", (error as Error).message);
    }
  });
}

/** Avisa os provedores próximos sobre um pedido pendente. */
export function notifyNearbyProviders(orderId: string, excludeCompanyId?: string): void {
  schedule(async () => {
    const pedido = await prisma.historico.findUnique({ where: { id: orderId } });
    if (!pedido || pedido.status !== "PENDENTE") return [];

    const providers = await findProvidersToNotify(pedido, excludeCompanyId);
    return providers.map(({ userId, distancia }) => ({
      userId,
      title: "Novo pedido por perto",
      body: `${pedido.servico} · ${formatDistance(distancia)}`,
      data: { type: "NEW_ORDER", orderId },
    }));
  });
}

const CLIENT_MESSAGES = {
  ACCEPTED: { title: "Pedido aceito", body: "Um profissional está a caminho." },
  COMPLETED: { title: "Atendimento concluído", body: "Seu atendimento foi finalizado." },
  RELEASED: { title: "Procurando outro profissional", body: "O profissional não poderá atender." },
};

/** Avisa o cliente sobre uma mudança feita pelo provedor. */
export function notifyClient(orderId: string, event: keyof typeof CLIENT_MESSAGES): void {
  schedule(async () => {
    const pedido = await prisma.historico.findUnique({
      where: { id: orderId },
      select: { userId: true },
    });
    if (!pedido?.userId) return [];
    return [{ userId: pedido.userId, ...CLIENT_MESSAGES[event], data: { type: `ORDER_${event}`, orderId } }];
  });
}

/** Avisa o provedor que o cliente cancelou um pedido já aceito. */
export function notifyProviderCancelled(orderId: string): void {
  schedule(async () => {
    const pedido = await prisma.historico.findUnique({
      where: { id: orderId },
      select: { servico: true, company: { select: { userId: true } } },
    });
    if (!pedido?.company) return [];
    return [{
      userId: pedido.company.userId,
      title: "Pedido cancelado",
      body: `O cliente cancelou o pedido de ${pedido.servico}.`,
      data: { type: "ORDER_CANCELLED", orderId },
    }];
  });
}
