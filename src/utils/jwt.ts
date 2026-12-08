import jwt from 'jsonwebtoken';
import type { CookieOptions } from 'express';
import { ENV } from '../config/env.js';
import { UserRole } from '../constants/roles.js';

export interface JwtPayload {
  userId: string;
  instituteId: string | null;
  role: UserRole;
  email: string;
}

export const signAccessToken = (payload: JwtPayload): string => {
  return jwt.sign(payload, ENV.JWT_ACCESS_SECRET, {
    expiresIn: ENV.JWT_ACCESS_EXPIRES_IN,
  } as jwt.SignOptions);
};

export const signRefreshToken = (payload: JwtPayload): string => {
  return jwt.sign(
    { ...payload, jti: crypto.randomUUID() },
    ENV.JWT_REFRESH_SECRET,
    {
      expiresIn: ENV.JWT_REFRESH_EXPIRES_IN,
    } as jwt.SignOptions
  );
};

export const verifyAccessToken = (token: string): JwtPayload => {
  return jwt.verify(token, ENV.JWT_ACCESS_SECRET) as JwtPayload;
};

export const verifyRefreshToken = (token: string): JwtPayload => {
  return jwt.verify(token, ENV.JWT_REFRESH_SECRET) as JwtPayload;
};

export const getRefreshTokenCookieOptions = (): CookieOptions => {
  const isProduction = ENV.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: ENV.COOKIE_SECURE,
    sameSite: isProduction ? 'strict' : 'lax',
    domain: ENV.NODE_ENV === 'production' ? ENV.COOKIE_DOMAIN : undefined,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    path: '/api/v1/auth',
  };
};
