/**
 * Route Handler — GET e PUT /api/provider (empresa do provedor).
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { requireProvider, text } from "@/src/modules/provider/provider";
import { cleanDocument, isValidDocument, isValidPhone } from "@/lib/masks";

// GET /api/provider — Empresa e serviços do provedor logado
export async function GET(): Promise<Response> {
  try {
    const auth = await requireProvider();
    if (auth instanceof Response) return auth;
    const { userId } = auth;

    const company = await prisma.company.findUnique({
      where: { userId },
      include: { services: { orderBy: { createdAt: "asc" } } },
    });

    return successResponse({ company });
  } catch (error) {
    console.error("[GET /api/provider] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}

// PUT /api/provider — Cadastrar ou atualizar a empresa
export async function PUT(request: Request): Promise<Response> {
  try {
    const auth = await requireProvider();
    if (auth instanceof Response) return auth;
    const { userId } = auth;

    const body = await request.json().catch(() => null);

    const data = {
      nome: text(body?.nome),
      documento: text(body?.documento).toUpperCase(),
      telefone: text(body?.telefone),
      endereco: text(body?.endereco),
      descricao: text(body?.descricao),
    };

    if (!data.nome || !data.telefone || !data.endereco) {
      return errorResponse("VALIDATION_ERROR", "Preencha nome, telefone e endereço.", 400);
    }
    if (!isValidDocument(data.documento)) {
      return errorResponse("VALIDATION_ERROR", "CNPJ ou CPF inválido.", 400);
    }
    if (!isValidPhone(data.telefone)) {
      return errorResponse("VALIDATION_ERROR", "Telefone inválido. Use (11) 91234-5678.", 400);
    }
    // Salva o documento sem pontuação
    data.documento = cleanDocument(data.documento);
    if (Object.values(data).some((value) => value.length > 300)) {
      return errorResponse("VALIDATION_ERROR", "Campos com no máximo 300 caracteres.", 400);
    }

    const company = await prisma.company.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
      include: { services: { orderBy: { createdAt: "asc" } } },
    });

    return successResponse({ company });
  } catch (error) {
    console.error("[PUT /api/provider] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
