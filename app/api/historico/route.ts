/**
 * Route Handler — GET e POST /api/historico (pedidos de assistência).
 *
 * O nome e o preço do serviço vêm do banco, nunca do cliente.
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { getSessionUser, unauthorized } from "@/src/lib/session";
import { toLatLng } from "@/lib/geo";
import { notifyNearbyProviders } from "@/src/modules/notifications/order-notifications";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

// GET /api/historico — Pedidos do usuário logado (mais recentes primeiro)
export async function GET(): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const pedidos = await prisma.historico.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    // Ícone e dados do catálogo (para solicitar novamente)
    const tipos = await prisma.serviceType.findMany({
      where: { id: { in: pedidos.map((p) => p.serviceTypeId) } },
    });
    const porId = new Map(tipos.map((t) => [t.id, t]));

    return successResponse({
      data: pedidos.map((p) => {
        const tipo = porId.get(p.serviceTypeId);
        return { ...p, icone: tipo?.icon ?? "🛠️", tipo: tipo?.active ? tipo : null };
      }),
    });
  } catch (error) {
    console.error("[GET /api/historico] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}

// POST /api/historico — Registrar pedido
export async function POST(request: Request): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => null);

    const serviceTypeId = text(body?.serviceTypeId);
    const vehicleId = text(body?.vehicleId);
    const endereco = text(body?.endereco);

    const posicao = toLatLng(body?.latitude, body?.longitude);

    if (!posicao) {
      return errorResponse("VALIDATION_ERROR", "Localização é obrigatória.", 400);
    }
    if (!UUID.test(serviceTypeId)) {
      return errorResponse("VALIDATION_ERROR", "Serviço inválido.", 400);
    }
    if (!endereco || endereco.length > 300) {
      return errorResponse("VALIDATION_ERROR", "Endereço é obrigatório (máx. 300 caracteres).", 400);
    }

    const service = await prisma.serviceType.findUnique({ where: { id: serviceTypeId } });
    if (!service || !service.active) {
      return errorResponse("SERVICE_NOT_FOUND", "Serviço não disponível.", 404);
    }

    // O veículo precisa ser do usuário; alguns serviços não exigem veículo
    let veiculo = "";
    if (service.requiresVehicle) {
      const vehicle = UUID.test(vehicleId)
        ? await prisma.vehicle.findFirst({ where: { id: vehicleId, userId: user.id } })
        : null;
      if (!vehicle) {
        return errorResponse("VEHICLE_REQUIRED", "Selecione um veículo cadastrado.", 400);
      }
      veiculo = `${vehicle.marca} ${vehicle.modelo} · ${vehicle.placa}`;
    }

    const registrar = await prisma.historico.create({
      data: {
        userId: user.id,
        serviceTypeId: service.id,
        servico: service.name,
        preco: service.basePrice,
        veiculo,
        endereco,
        latitude: posicao.lat,
        longitude: posicao.lng,
      },
    });

    notifyNearbyProviders(registrar.id);

    return successResponse({ historico: registrar }, 201);
  } catch (error) {
    console.error("[POST /api/historico] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
