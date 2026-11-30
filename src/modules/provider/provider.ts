/**
 * Utilitários compartilhados pelas rotas do provedor de serviço.
 *
 * ATENÇÃO: ainda não há sessão no servidor, então o `userId` vem do cliente.
 * Quando o cookie de sessão existir, o ID deve ser lido dele.
 */

import { prisma } from "@/src/lib/prisma";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUUID(value: string): boolean {
  return UUID.test(value);
}

export function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Retorna o usuário somente se ele existir e for provedor de serviço. */
export async function findProvider(userId: string) {
  if (!isUUID(userId)) return null;
  return prisma.user.findFirst({
    where: { id: userId, role: "WORKER" },
    select: { id: true },
  });
}
