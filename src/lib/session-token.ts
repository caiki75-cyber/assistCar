/**
 * Token de sessão assinado com HMAC-SHA256: `<payload>.<assinatura>`.
 *
 * O conteúdo é legível, mas não pode ser alterado sem a chave secreta.
 * Funções puras, sem dependência do Next.js.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

/** Duração da sessão no navegador: 7 dias. */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;
/** Duração do token do aplicativo: 30 dias. */
export const APP_TOKEN_MAX_AGE = 60 * 60 * 24 * 30;

function sign(payload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(payload).digest();
}

export function createToken(
  userId: string,
  secret: string,
  now = Date.now(),
  maxAge = SESSION_MAX_AGE
): string {
  const exp = Math.floor(now / 1000) + maxAge;
  const payload = Buffer.from(JSON.stringify({ userId, exp })).toString("base64url");
  return `${payload}.${sign(payload, secret).toString("base64url")}`;
}

/** Retorna o ID do usuário, ou null se o token for inválido ou estiver expirado. */
export function verifyToken(token: string, secret: string, now = Date.now()): string | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;

  const expected = sign(payload, secret);
  const received = Buffer.from(signature, "base64url");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;

  try {
    const { userId, exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof userId !== "string" || typeof exp !== "number") return null;
    return exp * 1000 > now ? userId : null;
  } catch {
    return null;
  }
}
