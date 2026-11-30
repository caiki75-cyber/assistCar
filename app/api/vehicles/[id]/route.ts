/**
 * Route Handler — DELETE /api/vehicles/[id] (excluir veículo).
 */

import type { NextRequest } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { getSessionUser, unauthorized } from "@/src/lib/session";
import { isUUID } from "@/src/modules/provider/provider";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await params;
    if (!isUUID(id)) {
      return errorResponse("INVALID_ID", "ID inválido.", 400);
    }

    // Só remove se o veículo for deste usuário
    const { count } = await prisma.vehicle.deleteMany({ where: { id, userId: user.id } });
    if (count === 0) {
      return errorResponse("VEHICLE_NOT_FOUND", "Veículo não encontrado.", 404);
    }

    return successResponse({ id });
  } catch (error) {
    console.error("[DELETE /api/vehicles/:id] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
