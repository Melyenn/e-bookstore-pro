import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getEnv } from '../env';
import { AppError } from '../errors';

export const AUTH_COOKIE = 'token';
const MAX_AGE_SEC = 7 * 24 * 60 * 60;

export interface AuthUser {
  id: string;
  email: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

export function setAuthCookie(res: Response, user: AuthUser) {
  const token = jwt.sign({ sub: user.id, email: user.email }, getEnv().JWT_SECRET, { expiresIn: MAX_AGE_SEC });
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: getEnv().isProduction,
    sameSite: 'lax',
    maxAge: MAX_AGE_SEC * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(AUTH_COOKIE, { httpOnly: true, secure: getEnv().isProduction, sameSite: 'lax', path: '/' });
}

export function readUser(req: Request): AuthUser | undefined {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return undefined;
  try {
    const payload = jwt.verify(token, getEnv().JWT_SECRET) as jwt.JwtPayload;
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') return undefined;
    return { id: payload.sub, email: payload.email };
  } catch {
    return undefined;
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const user = readUser(req);
  if (!user) return next(new AppError(401, 'UNAUTHENTICATED', 'Please log in to continue.'));
  req.user = user;
  next();
}
