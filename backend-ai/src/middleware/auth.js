import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../errors.js';

export function authenticate(req, _res, next) {
  try {
    const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');
    if (!match) throw new Error('Bearer token missing');
    const claims = jwt.verify(match[1], config.jwtSecret, { algorithms: ['HS256'], issuer: 'studentos-core', clockTolerance: 60 });
    if (typeof claims.sub !== 'string' || !/^[1-9]\d{0,18}$/.test(claims.sub) || !Number.isFinite(claims.exp)) {
      throw new Error('Required claims missing');
    }
    req.student = { id: claims.sub, token: match[1] };
    next();
  } catch {
    next(new HttpError(401, 'Sign in to continue.'));
  }
}
