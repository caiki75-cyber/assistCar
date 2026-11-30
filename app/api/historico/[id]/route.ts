/**
 * Route Handler — GET e PATCH /api/historico/[id] (acompanhamento do cliente).
 *
 * Todas as consultas filtram pelo usuário da sessão.
 */

import type { NextRequest } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { getSessionUser, unauthorized } from "@/src/lib/session";
import { isUUID } from "@/src/modules/provider/provider";
import { isFresh, toLatLng } from "@/lib/geo";
import { notifyProviderCancelled } from "@/src/modules/notifications/order-notifications";

type RouteParams = { params: Promise<{ id: string }> };

const notFound = () => errorResponse("ORDER_NOT_FOUND", "Pedido não encontrado.", 404);

// GET — Situação do pedido e posição do provedor (somente após o aceite)
export async function GET(_request: NextRequest, { params }: RouteParams): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await params;
    if (!isUUID(id)) return notFound();

    const pedido = await prisma.historico.findFirst({
      where: { id, userId: user.id },
      include: { company: true },
    });
    if (!pedido) return notFound();

    const company = pedido.status === "ACEITO" ? pedido.company : null;

    return successResponse({
      pedido: {
        id: pedido.id,
        status: pedido.status,
        servico: pedido.servico,
        endereco: pedido.endereco,
        posicao: toLatLng(pedido.latitude, pedido.longitude),
      },
      provedor: company && {
        nome: company.nome,
        telefone: company.telefone,
        posicao: isFresh(company.locationAt) ? toLatLng(company.latitude, company.longitude) : null,
      },
    });
  } catch (error) {
    console.error("[GET /api/historico/:id] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}

// PATCH — { status: "CANCELADO" } ou { latitude, longitude }
export async function PATCH(request: NextRequest, { params }: RouteParams): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const { id } = await params;
    if (!isUUID(id)) return notFound();

    const body = await request.json().catch(() => null);
    const cancelar = body?.status === "CANCELADO";
    const posicao = toLatLng(body?.latitude, body?.longitude);

    if (!cancelar && !posicao) {
      return errorResponse("VALIDATION_ERROR", "Informe a localização ou o cancelamento.", 400);
    }

    const { count } = await prisma.historico.updateMany({
      where: { id, userId: user.id, status: { in: ["PENDENTE", "ACEITO"] } },
      // Ao cancelar, a localização do cliente é apagada
      data: cancelar
        ? { status: "CANCELADO", latitude: null, longitude: null }
        : { latitude: posicao!.lat, longitude: posicao!.lng },
    });
    if (count === 0) {
      return errorResponse("ORDER_CLOSED", "Este pedido já foi encerrado.", 409);
    }

    // Só há quem avisar se o pedido já tinha sido aceito
    if (cancelar) notifyProviderCancelled(id);

    return successResponse({ ok: true });
  } catch (error) {
    console.error("[PATCH /api/historico/:id] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
