/**
 * Route Handler — GET /api/provider/orders (pedidos do provedor).
 *
 * Pedidos pendentes mostram apenas serviço, veículo e distância. Endereço,
 * contato e posição do cliente só são revelados depois do aceite.
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { requireProvider } from "@/src/modules/provider/provider";
import { findNearbyOrders } from "@/src/modules/provider/orders";
import { toLatLng } from "@/lib/geo";

export async function GET(): Promise<Response> {
  try {
    const auth = await requireProvider();
    if (auth instanceof Response) return auth;

    const company = await prisma.company.findUnique({
      where: { userId: auth.userId },
      include: { services: true },
    });
    if (!company) return successResponse({ ativo: null, pendentes: [] });

    const ativo = await prisma.historico.findFirst({
      where: { companyId: company.id, status: "ACEITO" },
      include: { user: { select: { name: true, phone: true } } },
    });

    if (ativo) {
      return successResponse({
        ativo: {
          id: ativo.id,
          servico: ativo.servico,
          veiculo: ativo.veiculo,
          endereco: ativo.endereco,
          cliente: ativo.user?.name ?? "Cliente",
          telefone: ativo.user?.phone ?? "",
          posicao: toLatLng(ativo.latitude, ativo.longitude),
        },
        pendentes: [],
      });
    }

    const pendentes = (await findNearbyOrders(company)).map(({ pedido, distancia }) => ({
      id: pedido.id,
      servico: pedido.servico,
      veiculo: pedido.veiculo,
      distancia,
    }));

    return successResponse({ ativo: null, pendentes });
  } catch (error) {
    console.error("[GET /api/provider/orders] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
