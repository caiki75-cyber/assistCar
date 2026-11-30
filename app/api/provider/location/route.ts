/**
 * Route Handler — PUT /api/provider/location (ficar online e enviar posição).
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { requireProvider } from "@/src/modules/provider/provider";
import { toLatLng } from "@/lib/geo";

export async function PUT(request: Request): Promise<Response> {
  try {
    const auth = await requireProvider();
    if (auth instanceof Response) return auth;

    const body = await request.json().catch(() => null);
    const online = body?.online === true;
    const posicao = toLatLng(body?.latitude, body?.longitude);

    if (online && !posicao) {
      return errorResponse("VALIDATION_ERROR", "Localização inválida.", 400);
    }

    const { count } = await prisma.company.updateMany({
      where: { userId: auth.userId },
      // Ao ficar offline, a localização é apagada
      data: online
        ? { online: true, latitude: posicao!.lat, longitude: posicao!.lng, locationAt: new Date() }
        : { online: false, latitude: null, longitude: null, locationAt: null },
    });
    if (count === 0) {
      return errorResponse("COMPANY_REQUIRED", "Cadastre a empresa antes de ficar online.", 409);
    }

    return successResponse({ online });
  } catch (error) {
    console.error("[PUT /api/provider/location] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
