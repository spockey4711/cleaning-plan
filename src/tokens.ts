import crypto from 'node:crypto';
import { config } from './config.js';

/**
 * Signierter Erledigt-Link. Jedes Token bindet Person + Woche + Aufgabe und ist
 * per HMAC signiert – niemand kann fremde Aufgaben abhaken oder Werte fälschen.
 * Payload ist nicht geheim, nur die Signatur schützt vor Manipulation.
 */
export interface TokenPayload {
  w: string; // weekId, z.B. "2026-W30"
  p: number; // person index
  t: number; // task index
}

function b64url(buf: Buffer): string {
  return buf.toString('base64url');
}

function sign(data: string): string {
  return crypto.createHmac('sha256', config.tokenSecret).update(data).digest('base64url');
}

export function makeToken(payload: TokenPayload): string {
  const data = b64url(Buffer.from(JSON.stringify(payload)));
  return `${data}.${sign(data)}`;
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = sign(data);
  // zeitkonstanter Vergleich
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (
      typeof payload.w === 'string' &&
      typeof payload.p === 'number' &&
      typeof payload.t === 'number'
    ) {
      return payload as TokenPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function completeUrl(payload: TokenPayload): string {
  return `${config.publicBaseUrl}/complete?token=${encodeURIComponent(makeToken(payload))}`;
}
