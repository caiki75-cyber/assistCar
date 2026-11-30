/**
 * Route Handler — GET /api/auth/me (usuário da sessão atual).
 */

import { errorResponse, successResponse } from "@/src/lib/api-response";
import { prisma } from "@/src/lib/prisma";
import { getSessionUser, unauthorized } from "@/src/lib/session";

export async function GET(): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    // A foto é lida só aqui, para não pesar nas demais rotas autenticadas
    const extra = await prisma.user.findUnique({
      where: { id: user.id },
      select: { photo: true },
    });

    return successResponse({ user: { ...user, photo: extra?.photo ?? null } });
  } catch (error) {
    console.error("[GET /api/auth/me] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
