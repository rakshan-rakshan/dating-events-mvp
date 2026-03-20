import { Router } from 'express';
import { z } from 'zod';
import QRCode from 'qrcode';
import { requireAuth, AuthenticatedRequest } from '../../middleware/auth.js';
import { supabaseAdmin } from '../../config/supabase.js';
import { ApiError } from '../../lib/errors.js';

const router = Router();

router.use(requireAuth);

// ── POST /api/v1/bookings ───────────────────────────────────

const createBookingSchema = z.object({
  event_id: z.number(),
  seat_count: z.number().int().min(1).max(4).default(1),
  group_id: z.number().optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const body = createBookingSchema.parse(req.body);

    // 1. Get event details
    const { data: event, error: eventError } = await supabaseAdmin
      .from('events')
      .select('id, price, currency, status, available_seats, total_seats')
      .eq('id', body.event_id)
      .single();

    if (eventError || !event) throw ApiError.notFound('Event');
    if (event.status !== 'booking_open') throw ApiError.badRequest('Event is not open for booking');
    if (event.available_seats < body.seat_count) throw ApiError.badRequest('Not enough seats available');

    // 2. Check for duplicate booking
    const { data: existing } = await supabaseAdmin
      .from('bookings')
      .select('id')
      .eq('user_id', user.id)
      .eq('event_id', body.event_id)
      .not('status', 'eq', 'cancelled')
      .single();

    if (existing) throw ApiError.conflict('You already have a booking for this event');

    // 3. Atomic seat decrement (prevents race conditions)
    const { data: seatsOk } = await supabaseAdmin.rpc('decrement_seats', {
      p_event_id: body.event_id,
      p_count: body.seat_count,
    });

    if (!seatsOk) throw ApiError.conflict('Seats no longer available');

    // 4. Calculate total
    const totalAmount = Number(event.price) * body.seat_count;

    // 5. Generate QR code
    const bookingRef = `EVT-${body.event_id}-${user.id.slice(0, 8)}-${Date.now()}`;
    const qrDataUrl = await QRCode.toDataURL(bookingRef, { width: 300, margin: 2 });

    // 6. Create booking
    const { data: booking, error: bookingError } = await supabaseAdmin
      .from('bookings')
      .insert({
        user_id: user.id,
        event_id: body.event_id,
        group_id: body.group_id || null,
        seat_count: body.seat_count,
        status: 'pending',
        qr_code: qrDataUrl,
        total_amount: totalAmount,
        currency: event.currency,
      })
      .select()
      .single();

    if (bookingError) {
      // Rollback seats if booking creation fails
      await supabaseAdmin.rpc('increment_seats', {
        p_event_id: body.event_id,
        p_count: body.seat_count,
      });
      throw ApiError.badRequest('Failed to create booking');
    }

    res.status(201)
      .header('Location', `/api/v1/bookings/${booking.id}`)
      .json({ data: booking });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/bookings/me ─────────────────────────────────

router.get('/me', async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;

    const { data, error } = await supabaseAdmin
      .from('bookings')
      .select(`
        *,
        events (
          id, title, event_date, door_time, price, status, image_url,
          venues ( name, address, city )
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw ApiError.badRequest(error.message);

    res.json({ data: data || [] });
  } catch (err) {
    next(err);
  }
});

// ── Group Booking (MUST be before /:id routes) ─────────────

// POST /api/v1/bookings/groups — create a group
router.post('/groups', async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const body = z.object({ event_id: z.number() }).parse(req.body);

    const { data, error } = await supabaseAdmin
      .from('booking_groups')
      .insert({ event_id: body.event_id, created_by: user.id })
      .select()
      .single();

    if (error) throw ApiError.badRequest(error.message);

    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/bookings/groups/:code — get group by invite code
router.get('/groups/:code', async (req, res, next) => {
  try {
    const code = req.params.code;

    const { data, error } = await supabaseAdmin
      .from('booking_groups')
      .select('*, events ( id, title, event_date, price )')
      .eq('invite_code', code)
      .single();

    if (error || !data) throw ApiError.notFound('Booking group');

    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/bookings/:id ────────────────────────────────

router.get('/:id', async (req, res, next) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const id = z.coerce.number().parse(req.params.id);

    const { data, error } = await supabaseAdmin
      .from('bookings')
      .select(`
        *,
        events (
          id, title, event_date, door_time, end_time, price, status,
          rounds, round_duration, drink_included, image_url,
          venues ( name, address, city, latitude, longitude )
        )
      `)
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !data) throw ApiError.notFound('Booking');

    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/bookings/:id/cancel ────────────────────────

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const id = z.coerce.number().parse(req.params.id);

    // Get booking
    const { data: booking, error } = await supabaseAdmin
      .from('bookings')
      .select('id, event_id, seat_count, status')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !booking) throw ApiError.notFound('Booking');
    if (booking.status === 'cancelled') throw ApiError.badRequest('Booking already cancelled');
    if (booking.status === 'checked_in') throw ApiError.badRequest('Cannot cancel after check-in');

    // Update booking status
    const { data: updated } = await supabaseAdmin
      .from('bookings')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    // Restore seats
    await supabaseAdmin.rpc('increment_seats', {
      p_event_id: booking.event_id,
      p_count: booking.seat_count,
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
