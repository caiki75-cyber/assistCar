/**
 * Route Handler — POST e DELETE /api/push-tokens (aparelhos que recebem notificações).
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { getSessionUser, unauthorized } from "@/src/lib/session";
import { EXPO_TOKEN_REGEX } from "@/src/lib/push";

function readToken(value: unknown): string | null {
  return typeof value === "string" && value.length <= 200 && EXPO_TOKEN_REGEX.test(value) ? value : null;
}

const invalidToken = () =>
  errorResponse("VALIDATION_ERROR", "Token de notificação inválido.", 400);

// POST { token, platform } — Registrar o aparelho para o usuário logado
export async function POST(request: Request): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => null);
    const token = readToken(body?.token);
    const platform = body?.platform;
    if (!token) return invalidToken();
    if (platform !== "ios" && platform !== "android") {
      return errorResponse("VALIDATION_ERROR", 'Plataforma deve ser "ios" ou "android".', 400);
    }

    // Se o aparelho trocar de conta, o token passa para o novo usuário
    await prisma.pushToken.upsert({
      where: { token },
      create: { token, platform, userId: user.id },
      update: { platform, userId: user.id },
    });

    return successResponse({ ok: true }, 201);
  } catch (error) {
    console.error("[POST /api/push-tokens] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}

// DELETE { token } — Parar de notificar o aparelho (usar ao sair da conta)
export async function DELETE(request: Request): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => null);
    const token = readToken(body?.token);
    if (!token) return invalidToken();

    await prisma.pushToken.deleteMany({ where: { token, userId: user.id } });
    return successResponse({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/push-tokens] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
