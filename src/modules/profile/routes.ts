import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, AuthenticatedRequest } from '../../middleware/auth.js';
import { supabaseAdmin } from '../../config/supabase.js';
import { ApiError } from '../../lib/errors.js';

const router = Router();

// All profile routes require auth
router.use(requireAuth);

// ── GET /api/v1/profiles/me ─────────────────────────────────

router.get('/me', async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (error || !data) throw ApiError.notFound('Profile');

    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/profiles ───────────────────────────────────

const createProfileSchema = z.object({
  age: z.number().int().min(18).max(100),
  gender: z.enum(['male', 'female', 'non_binary', 'other']),
  gender_preference: z.array(z.enum(['male', 'female', 'non_binary', 'other'])).min(1),
  city: z.string().min(1).max(100),
  languages: z.array(z.string()).min(1),
  relationship_goal: z.enum(['casual', 'long_term', 'open']).optional(),
  age_pref_min: z.number().int().min(18).max(100).default(18),
  age_pref_max: z.number().int().min(18).max(100).default(99),
  interests: z.array(z.string()).default([]),
  smoking: z.enum(['yes', 'no', 'occasional']).optional(),
  alcohol: z.enum(['yes', 'no', 'social']).optional(),
  children: z.enum(['has', 'wants', 'no', 'open']).optional(),
  education: z.string().optional(),
  social_energy: z.enum(['introvert', 'extrovert', 'ambivert']).optional(),
  bio: z.string().max(500).optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const body = createProfileSchema.parse(req.body);

    // Check if profile already exists
    const { data: existing } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (existing) throw ApiError.conflict('Profile already exists. Use PUT to update.');

    const profileData = {
      ...body,
      user_id: user.id,
      profile_complete: Boolean(
        body.age && body.gender && body.gender_preference.length > 0 &&
        body.city && body.languages.length > 0
      ),
    };

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .insert(profileData)
      .select()
      .single();

    if (error) throw ApiError.badRequest(error.message);

    res.status(201)
      .header('Location', `/api/v1/profiles/me`)
      .json({ data });
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/v1/profiles/me ─────────────────────────────────

const updateProfileSchema = createProfileSchema.partial();

router.put('/me', async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const body = updateProfileSchema.parse(req.body);

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({
        ...body,
        profile_complete: Boolean(
          body.age && body.gender && body.city
        ),
      })
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) throw ApiError.badRequest(error.message);
    if (!data) throw ApiError.notFound('Profile');

    res.json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
