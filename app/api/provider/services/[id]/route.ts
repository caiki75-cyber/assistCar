/**
 * Route Handler — DELETE /api/provider/services/[id] (remover serviço).
 */

import type { NextRequest } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { isUUID, requireProvider } from "@/src/modules/provider/provider";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const auth = await requireProvider();
    if (auth instanceof Response) return auth;
    const { userId } = auth;

    const { id } = await params;
    if (!isUUID(id)) {
      return errorResponse("INVALID_ID", "ID inválido.", 400);
    }

    // Só remove se o serviço pertencer à empresa deste provedor
    const { count } = await prisma.providerService.deleteMany({
      where: { id, company: { userId } },
    });
    if (count === 0) {
      return errorResponse("SERVICE_NOT_FOUND", "Serviço não encontrado.", 404);
    }

    return successResponse({ id });
  } catch (error) {
    console.error("[DELETE /api/provider/services/:id] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
