import { Request, Response, NextFunction } from 'express';

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!(req.session as any).userId) {
    res.redirect('/login');
    return;
  }
  next();
}

export function redirectIfAuthenticated(req: Request, res: Response, next: NextFunction): void {
  if ((req.session as any).userId) {
    res.redirect('/dashboard');
    return;
  }
  next();
}
