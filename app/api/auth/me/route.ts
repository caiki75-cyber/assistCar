/**
 * Route Handler — GET /api/auth/me (usuário da sessão atual).
 */

import { errorResponse, successResponse } from "@/src/lib/api-response";
import { getSessionUser, unauthorized } from "@/src/lib/session";

export async function GET(): Promise<Response> {
  try {
    const user = await getSessionUser();
    return user ? successResponse({ user }) : unauthorized();
  } catch (error) {
    console.error("[GET /api/auth/me] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
