import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireAdmin, AuthenticatedRequest } from '../../middleware/auth.js';
import { supabaseAdmin } from '../../config/supabase.js';
import { ApiError } from '../../lib/errors.js';

const router = Router();

// ── GET /api/v1/events ──────────────────────────────────────
// Public listing with filters + cursor pagination

const listEventsSchema = z.object({
  city: z.string().optional(),
  event_type: z.enum(['standard', 'premium', 'themed']).optional(),
  min_price: z.coerce.number().optional(),
  max_price: z.coerce.number().optional(),
  after_date: z.string().datetime().optional(),
  before_date: z.string().datetime().optional(),
  cursor: z.coerce.number().optional(),
  limit: z.coerce.number().min(1).max(50).default(20),
  sort: z.enum(['-event_date', 'event_date', 'price', '-price']).default('event_date'),
});

router.get('/', async (req, res, next) => {
  try {
    const params = listEventsSchema.parse(req.query);
    const limit = params.limit;

    let query = supabaseAdmin
      .from('events')
      .select(`
        id, title, description, event_date, door_time, price, currency,
        total_seats, available_seats, age_min, age_max, drink_included,
        rounds, round_duration, event_type, status, image_url,
        venues ( id, name, address, city, image_url )
      `)
      .in('status', ['published', 'booking_open'])
      .limit(limit + 1); // Fetch one extra to detect has_next

    // Filters
    if (params.city) {
      // Supabase: filter on foreign table using !inner join
      query = supabaseAdmin
        .from('events')
        .select(`
          id, title, description, event_date, door_time, price, currency,
          total_seats, available_seats, age_min, age_max, drink_included,
          rounds, round_duration, event_type, status, image_url,
          venues!inner ( id, name, address, city, image_url )
        `)
        .eq('venues.city', params.city)
        .in('status', ['published', 'booking_open'])
        .limit(limit + 1);
    }
    if (params.event_type) {
      query = query.eq('event_type', params.event_type);
    }
    if (params.min_price) {
      query = query.gte('price', params.min_price);
    }
    if (params.max_price) {
      query = query.lte('price', params.max_price);
    }
    if (params.after_date) {
      query = query.gte('event_date', params.after_date);
    }
    if (params.before_date) {
      query = query.lte('event_date', params.before_date);
    }

    // Cursor pagination (O(1) per ECC postgres-patterns)
    if (params.cursor) {
      query = query.gt('id', params.cursor);
    }

    // Sorting
    const sortField = params.sort.replace('-', '');
    const ascending = !params.sort.startsWith('-');
    query = query.order(sortField, { ascending });

    const { data, error } = await query;
    if (error) throw ApiError.badRequest(error.message);

    const hasNext = (data?.length || 0) > limit;
    const items = data?.slice(0, limit) || [];

    res.json({
      data: items,
      meta: {
        has_next: hasNext,
        ...(hasNext && items.length > 0 && {
          next_cursor: items[items.length - 1].id,
        }),
        count: items.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/events/:id ──────────────────────────────────

router.get('/:id', async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params.id);

    const { data, error } = await supabaseAdmin
      .from('events')
      .select(`
        *,
        venues ( id, name, address, city, latitude, longitude, image_url, description )
      `)
      .eq('id', id)
      .single();

    if (error || !data) throw ApiError.notFound('Event');

    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/events (admin only) ────────────────────────

const createEventSchema = z.object({
  venue_id: z.number(),
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  event_date: z.string().datetime(),
  door_time: z.string().datetime(),
  end_time: z.string().datetime().optional(),
  price: z.number().positive(),
  currency: z.string().default('EUR'),
  total_seats: z.number().int().min(16).max(48),
  age_min: z.number().int().min(18).default(18),
  age_max: z.number().int().max(100).default(99),
  drink_included: z.string().default('one drink'),
  rounds: z.number().int().min(1).max(8).default(4),
  round_duration: z.number().int().min(5).max(30).default(15),
  event_type: z.enum(['standard', 'premium', 'themed']).default('standard'),
  status: z.enum(['draft', 'published', 'booking_open']).default('draft'),
  image_url: z.string().url().optional(),
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = createEventSchema.parse(req.body);

    const eventData = {
      ...body,
      available_seats: body.total_seats,
    };

    const { data, error } = await supabaseAdmin
      .from('events')
      .insert(eventData)
      .select()
      .single();

    if (error) throw ApiError.badRequest(error.message);

    res.status(201)
      .header('Location', `/api/v1/events/${data.id}`)
      .json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
