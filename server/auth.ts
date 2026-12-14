import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export interface ScryptCredentials {
  salt: string;
  hash: string;
}

export function hashPasswordScrypt(password: string, salt?: string): ScryptCredentials {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, actualSalt, 64);
  return {
    salt: actualSalt,
    hash: derivedKey.toString('hex'),
  };
}

export function verifyPasswordScrypt(password: string, salt: string, expectedHashHex: string): boolean {
  const derivedKey = crypto.scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expectedHashHex, 'hex');
  if (derivedKey.length !== expectedBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(derivedKey, expectedBuffer);
}

export interface TokenPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

export function issueAdminToken(
  username: string,
  secret: string,
  ttlSeconds = 28_800
): { token: string; expiresAt: number } {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: username,
    role: 'admin',
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: payload.exp * 1000,
  };
}

export function verifyAdminToken(token: string, secret: string): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSigBuffer = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();

  let providedSigBuffer: Buffer;
  try {
    providedSigBuffer = Buffer.from(providedSig, 'base64url');
  } catch {
    return null;
  }

  if (expectedSigBuffer.length !== providedSigBuffer.length) {
    return null;
  }

  if (!crypto.timingSafeEqual(expectedSigBuffer, providedSigBuffer)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as TokenPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (decoded.role !== 'admin' || typeof decoded.exp !== 'number' || decoded.exp <= nowSec) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function createAdminAuthMiddleware(secret: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Ruxsat etilmegen. Komendant (Admin) avtorizaciyası talap etiledi.',
      });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const verified = verifyAdminToken(token, secret);
    if (!verified) {
      res.status(401).json({
        error: 'Token jaramsız yamasa múddeti ótken. Qaytadan sistemaǵa kiriń.',
      });
      return;
    }

    (req as Request & { adminUser?: TokenPayload }).adminUser = verified;
    next();
  };
}

export interface RateLimiterOptions {
  maxAttempts: number;
  windowMs: number;
}

export function createSlidingWindowRateLimiter(options: RateLimiterOptions) {
  const attemptsByIp = new Map<string, number[]>();

  return {
    middleware(req: Request, res: Response, next: NextFunction): void {
      const ip =
        (typeof req.headers['x-forwarded-for'] === 'string'
          ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
          : undefined) ||
        req.ip ||
        req.socket.remoteAddress ||
        'unknown';

      const now = Date.now();
      const windowStart = now - options.windowMs;
      const previous = attemptsByIp.get(ip) ?? [];
      const recent = previous.filter((ts) => ts > windowStart);

      if (recent.length >= options.maxAttempts) {
        const oldestInWindow = recent[0] ?? now;
        const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + options.windowMs - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: `Kiriw urınısları shegaradan astı. ${retryAfterSec} sekundtan soń qayta urınıp kóriń.`,
          retry_after_seconds: retryAfterSec,
        });
        return;
      }

      recent.push(now);
      attemptsByIp.set(ip, recent);
      next();
    },
    reset(): void {
      attemptsByIp.clear();
    },
  };
}
