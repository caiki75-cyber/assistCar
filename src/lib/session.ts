/**
 * Sessão do usuário em cookie httpOnly.
 *
 * Somente para uso no servidor (Route Handlers).
 * O ID do usuário vem sempre do cookie assinado, nunca do corpo ou da URL.
 */

import { cookies } from "next/headers";
import { httpOnly, secure as cookieSecret } from "@/src/config/env";
import { errorResponse } from "@/src/lib/api-response";
import { prisma } from "@/src/lib/prisma";
import { createToken, SESSION_MAX_AGE, verifyToken } from "@/src/lib/session-token";

const COOKIE_NAME = "assistcar_session";

// Validada no momento do uso, para o build não depender do segredo
function getSecret(): string {
  if (!cookieSecret || cookieSecret.length < 32) {
    throw new Error('[session] Defina "COOKIE_SECRET" com pelo menos 32 caracteres.');
  }
  return cookieSecret;
}

const cookieOptions = {
  httpOnly,
  // Em produção, o cookie só trafega por HTTPS
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

export async function createSession(userId: string): Promise<void> {
  const token = createToken(userId, getSecret());
  (await cookies()).set(COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_MAX_AGE });
}

export async function destroySession(): Promise<void> {
  (await cookies()).set(COOKIE_NAME, "", { ...cookieOptions, maxAge: 0 });
}

/** Usuário logado, lido do banco (reflete exclusão e mudança de perfil). */
export async function getSessionUser() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  const userId = verifyToken(token, getSecret());
  if (!userId) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });
}

export const unauthorized = () =>
  errorResponse("UNAUTHENTICATED", "Faça login para continuar.", 401);

export const forbidden = () =>
  errorResponse("FORBIDDEN", "Você não tem permissão para esta ação.", 403);
