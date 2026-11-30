/**
 * Utilitários compartilhados pelas rotas do provedor de serviço.
 */

import { forbidden, getSessionUser, unauthorized } from "@/src/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUUID(value: string): boolean {
  return UUID.test(value);
}

export function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * ID do provedor logado, ou a resposta de erro a devolver
 * (401 sem sessão, 403 se a conta não for de provedor).
 */
export async function requireProvider(): Promise<{ userId: string } | Response> {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "WORKER") return forbidden();
  return { userId: user.id };
}
