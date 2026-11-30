/**
 * Route Handler — PUT e DELETE /api/profile/photo (foto do usuário logado).
 */

import { prisma } from "@/src/lib/prisma";
import { errorResponse, successResponse } from "@/src/lib/api-response";
import { getSessionUser, unauthorized } from "@/src/lib/session";

/** O navegador reduz a imagem para 256x256, bem abaixo deste limite. */
const MAX_LENGTH = 200_000;
const JPEG_DATA_URL = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;

// Confere o formato e os primeiros bytes de um arquivo JPEG
function isJpeg(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_LENGTH) return false;
  const match = JPEG_DATA_URL.exec(value);
  return !!match && Buffer.from(match[1].slice(0, 4), "base64").toString("hex") === "ffd8ff";
}

async function savePhoto(photo: string | null): Promise<Response> {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  await prisma.user.update({ where: { id: user.id }, data: { photo } });
  return successResponse({ ok: true });
}

export async function PUT(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => null);
    if (!isJpeg(body?.photo)) {
      return errorResponse("VALIDATION_ERROR", "Imagem inválida ou grande demais.", 400);
    }
    return await savePhoto(body.photo);
  } catch (error) {
    console.error("[PUT /api/profile/photo] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}

export async function DELETE(): Promise<Response> {
  try {
    return await savePhoto(null);
  } catch (error) {
    console.error("[DELETE /api/profile/photo] Erro inesperado:", (error as Error).message);
    return errorResponse("INTERNAL_ERROR", "Erro interno do servidor.", 500);
  }
}
