import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { ApiError } from '../lib/errors.js';

export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
  accessToken: string;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) throw ApiError.unauthorized('Missing authorization token');

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) throw ApiError.unauthorized('Invalid or expired token');

    // Fetch user role from our users table
    const { data: userData } = await supabaseAdmin
      .from('users')
      .select('role')
      .eq('id', data.user.id)
      .single();

    (req as AuthenticatedRequest).user = {
      id: data.user.id,
      email: data.user.email!,
      role: userData?.role || 'user',
    };
    (req as AuthenticatedRequest).accessToken = token;

    next();
  } catch (err) {
    next(err instanceof ApiError ? err : ApiError.unauthorized());
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const authReq = req as AuthenticatedRequest;
  if (authReq.user?.role !== 'admin') {
    return next(ApiError.forbidden('Admin access required'));
  }
  next();
}
