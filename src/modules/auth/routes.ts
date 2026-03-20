import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../../config/supabase.js';
import { ApiError } from '../../lib/errors.js';

const router = Router();

// ── POST /api/v1/auth/register ──────────────────────────────

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  full_name: z.string().min(1).max(100),
});

router.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);

    // Create user in Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: { full_name: body.full_name },
    });

    if (authError) {
      if (authError.message.includes('already registered')) {
        throw ApiError.conflict('Email already registered');
      }
      throw ApiError.badRequest(authError.message);
    }

    // Sync to our users table
    const { error: dbError } = await supabaseAdmin.from('users').insert({
      id: authData.user.id,
      email: body.email,
      full_name: body.full_name,
    });

    if (dbError) {
      // Rollback auth user if DB insert fails
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      throw ApiError.badRequest('Failed to create user profile');
    }

    res.status(201).json({
      data: {
        id: authData.user.id,
        email: authData.user.email,
        full_name: body.full_name,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/auth/login ─────────────────────────────────

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);

    const { data, error } = await supabaseAdmin.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });

    if (error) throw ApiError.unauthorized('Invalid email or password');

    res.json({
      data: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        user: {
          id: data.user.id,
          email: data.user.email,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/auth/refresh ───────────────────────────────

const refreshSchema = z.object({
  refresh_token: z.string().min(1),
});

router.post('/refresh', async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body);

    const { data, error } = await supabaseAdmin.auth.refreshSession({
      refresh_token: body.refresh_token,
    });

    if (error || !data.session) throw ApiError.unauthorized('Invalid refresh token');

    res.json({
      data: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
