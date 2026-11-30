/**
 * Route Handler — GET e POST /api/vehicles (veículos do usuário logado).
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { getSessionUser, unauthorized } from "@/src/lib/session";
import { text } from "@/src/modules/provider/provider";
import { isValidPlate, isValidYear } from "@/lib/masks";

// GET /api/vehicles — Listar
export async function GET(): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const data = await prisma.vehicle.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });

    return successResponse({ data });
  } catch (error) {
    console.error("[GET /api/vehicles] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}

// POST /api/vehicles — Cadastrar
export async function POST(request: Request): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) return unauthorized();

    const body = await request.json().catch(() => null);
    const marca = text(body?.marca);
    const modelo = text(body?.modelo);
    const cor = text(body?.cor);
    const ano = text(body?.ano);
    const placa = text(body?.placa).toUpperCase();

    if ([marca, modelo, cor].some((value) => !value || value.length > 60)) {
      return errorResponse("VALIDATION_ERROR", "Preencha marca, modelo e cor (máx. 60 caracteres).", 400);
    }
    if (!isValidYear(ano)) {
      return errorResponse("VALIDATION_ERROR", "Ano inválido. Informe 4 dígitos, ex.: 2020.", 400);
    }
    if (!isValidPlate(placa)) {
      return errorResponse("VALIDATION_ERROR", "Placa inválida. Use ABC-1234 ou ABC1D23.", 400);
    }

    const duplicated = await prisma.vehicle.findUnique({
      where: { userId_placa: { userId: user.id, placa } },
    });
    if (duplicated) {
      return errorResponse("VEHICLE_ALREADY_EXISTS", "Você já cadastrou um veículo com essa placa.", 409);
    }

    const vehicle = await prisma.vehicle.create({
      data: { userId: user.id, marca, modelo, cor, ano: Number(ano), placa },
    });

    return successResponse({ vehicle }, 201);
  } catch (error) {
    console.error("[POST /api/vehicles] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
