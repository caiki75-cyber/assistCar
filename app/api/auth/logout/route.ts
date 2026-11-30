/**
 * Route Handler — POST /api/auth/logout (encerrar a sessão).
 */

import { successResponse } from "@/src/lib/api-response";
import { destroySession } from "@/src/lib/session";

export async function POST(): Promise<Response> {
  await destroySession();
  return successResponse({ ok: true });
}
