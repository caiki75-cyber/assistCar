/**
 * Route Handler — PATCH /api/provider/orders/[id]
 * Corpo: { action: "aceitar" | "concluir" | "desistir" }
 */

import type { NextRequest } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { isUUID, requireProvider } from "@/src/modules/provider/provider";
import { findNearbyOrders } from "@/src/modules/provider/orders";
import { notifyClient, notifyNearbyProviders } from "@/src/modules/notifications/order-notifications";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const auth = await requireProvider();
    if (auth instanceof Response) return auth;

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const action = body?.action;

    if (!isUUID(id) || !["aceitar", "concluir", "desistir"].includes(action)) {
      return errorResponse("VALIDATION_ERROR", "Requisição inválida.", 400);
    }

    const company = await prisma.company.findUnique({
      where: { userId: auth.userId },
      include: { services: true },
    });
    if (!company) {
      return errorResponse("COMPANY_REQUIRED", "Cadastre a empresa primeiro.", 409);
    }

    if (action === "aceitar") {
      const emAndamento = await prisma.historico.count({
        where: { companyId: company.id, status: "ACEITO" },
      });
      if (emAndamento > 0) {
        return errorResponse("BUSY", "Conclua o atendimento atual antes de aceitar outro.", 409);
      }

      // Só aceita pedidos que realmente aparecem para este provedor
      const disponivel = (await findNearbyOrders(company)).some((o) => o.pedido.id === id);
      // A condição de status impede que dois provedores aceitem o mesmo pedido
      const { count } = disponivel
        ? await prisma.historico.updateMany({
            where: { id, status: "PENDENTE" },
            data: { status: "ACEITO", companyId: company.id },
          })
        : { count: 0 };
      if (count === 0) {
        return errorResponse("ORDER_UNAVAILABLE", "Este pedido não está mais disponível.", 409);
      }
    } else {
      const { count } = await prisma.historico.updateMany({
        where: { id, companyId: company.id, status: "ACEITO" },
        data: action === "concluir"
          ? { status: "CONCLUIDO", latitude: null, longitude: null }
          : { status: "PENDENTE", companyId: null },
      });
      if (count === 0) {
        return errorResponse("ORDER_CLOSED", "Este pedido já foi encerrado.", 409);
      }
    }

    if (action === "aceitar") notifyClient(id, "ACCEPTED");
    if (action === "concluir") notifyClient(id, "COMPLETED");
    if (action === "desistir") {
      notifyClient(id, "RELEASED");
      notifyNearbyProviders(id, company.id);
    }

    return successResponse({ ok: true });
  } catch (error) {
    console.error("[PATCH /api/provider/orders/:id] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
