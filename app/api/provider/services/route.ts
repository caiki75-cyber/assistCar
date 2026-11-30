/**
 * Route Handler — POST /api/provider/services (adicionar serviço da empresa).
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { findProvider, text } from "@/src/modules/provider/provider";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => null);

    const userId = text(body?.userId);
    if (!(await findProvider(userId))) {
      return errorResponse("NOT_A_PROVIDER", "Conta de provedor não encontrada.", 403);
    }

    const nome = text(body?.nome);
    const icone = text(body?.icone) || "🛠️";
    const descricao = text(body?.descricao);
    const preco = body?.preco;

    if (!nome || nome.length > 80) {
      return errorResponse("VALIDATION_ERROR", "Nome do serviço é obrigatório (máx. 80 caracteres).", 400);
    }
    if (icone.length > 16 || descricao.length > 300) {
      return errorResponse("VALIDATION_ERROR", "Ícone ou descrição muito longos.", 400);
    }
    if (!Number.isInteger(preco) || preco <= 0 || preco > 100_000_000) {
      return errorResponse("VALIDATION_ERROR", "Informe um preço válido.", 400);
    }

    const company = await prisma.company.findUnique({ where: { userId } });
    if (!company) {
      return errorResponse("COMPANY_REQUIRED", "Cadastre a empresa antes dos serviços.", 409);
    }

    const duplicated = await prisma.providerService.findFirst({
      where: { companyId: company.id, nome: { equals: nome, mode: "insensitive" } },
    });
    if (duplicated) {
      return errorResponse("SERVICE_ALREADY_EXISTS", "Sua empresa já oferece esse serviço.", 409);
    }

    const service = await prisma.providerService.create({
      data: { companyId: company.id, nome, icone, descricao, preco },
    });

    return successResponse({ service }, 201);
  } catch (error) {
    console.error("[POST /api/provider/services] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
