import { Router, raw } from 'express';
import { z } from 'zod';
import { requireAuth, AuthenticatedRequest } from '../../middleware/auth.js';
import { supabaseAdmin } from '../../config/supabase.js';
import { stripe } from '../../config/stripe.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../lib/errors.js';

const router = Router();

// ── POST /api/v1/payments/create-intent ─────────────────────
// Creates a Stripe PaymentIntent for a booking

router.post('/create-intent', requireAuth, async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;
    const body = z.object({ booking_id: z.number() }).parse(req.body);

    // Get booking
    const { data: booking, error } = await supabaseAdmin
      .from('bookings')
      .select('id, total_amount, currency, status, event_id')
      .eq('id', body.booking_id)
      .eq('user_id', user.id)
      .single();

    if (error || !booking) throw ApiError.notFound('Booking');
    if (booking.status !== 'pending') throw ApiError.badRequest('Booking is not in pending state');

    // Check for existing payment
    const { data: existingPayment } = await supabaseAdmin
      .from('payments')
      .select('stripe_payment_intent')
      .eq('booking_id', booking.id)
      .eq('status', 'pending')
      .single();

    if (existingPayment?.stripe_payment_intent) {
      // Retrieve existing intent
      const existingIntent = await stripe.paymentIntents.retrieve(
        existingPayment.stripe_payment_intent
      );
      return res.json({
        data: {
          client_secret: existingIntent.client_secret,
          payment_intent_id: existingIntent.id,
        },
      });
    }

    // Get or create Stripe customer
    let stripeCustomerId: string;
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });

    if (customers.data.length > 0) {
      stripeCustomerId = customers.data[0].id;
    } else {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { user_id: user.id },
      });
      stripeCustomerId = customer.id;
    }

    // Create PaymentIntent
    const amountInCents = Math.round(Number(booking.total_amount) * 100);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: booking.currency.toLowerCase(),
      customer: stripeCustomerId,
      metadata: {
        booking_id: String(booking.id),
        event_id: String(booking.event_id),
        user_id: user.id,
      },
      automatic_payment_methods: { enabled: true },
    });

    // Store payment record
    await supabaseAdmin.from('payments').insert({
      booking_id: booking.id,
      user_id: user.id,
      stripe_payment_intent: paymentIntent.id,
      stripe_customer_id: stripeCustomerId,
      amount: booking.total_amount,
      currency: booking.currency,
      status: 'pending',
    });

    res.status(201).json({
      data: {
        client_secret: paymentIntent.client_secret,
        payment_intent_id: paymentIntent.id,
        publishable_key: env.STRIPE_PUBLISHABLE_KEY,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/payments/webhook ───────────────────────────
// Stripe webhook — receives raw body (no JSON parsing)

router.post('/webhook', raw({ type: 'application/json' }), async (req, res, next) => {
  try {
    const sig = req.headers['stripe-signature'] as string;
    if (!sig) throw ApiError.badRequest('Missing Stripe signature');

    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, env.STRIPE_WEBHOOK_SECRET);
    } catch {
      throw ApiError.badRequest('Invalid webhook signature');
    }

    switch (event.type) {
      case 'payment_intent.succeeded': {
        const intent = event.data.object;
        const bookingId = Number(intent.metadata.booking_id);

        // Update payment status
        await supabaseAdmin
          .from('payments')
          .update({
            status: 'succeeded',
            receipt_url: (intent as any).latest_charge?.receipt_url || null,
          })
          .eq('stripe_payment_intent', intent.id);

        // Confirm booking
        await supabaseAdmin
          .from('bookings')
          .update({ status: 'confirmed' })
          .eq('id', bookingId);

        break;
      }

      case 'payment_intent.payment_failed': {
        const intent = event.data.object;
        const bookingId = Number(intent.metadata.booking_id);

        // Update payment status
        await supabaseAdmin
          .from('payments')
          .update({ status: 'failed' })
          .eq('stripe_payment_intent', intent.id);

        // Get booking to restore seats
        const { data: booking } = await supabaseAdmin
          .from('bookings')
          .select('event_id, seat_count')
          .eq('id', bookingId)
          .single();

        if (booking) {
          await supabaseAdmin
            .from('bookings')
            .update({ status: 'cancelled' })
            .eq('id', bookingId);

          await supabaseAdmin.rpc('increment_seats', {
            p_event_id: booking.event_id,
            p_count: booking.seat_count,
          });
        }

        break;
      }
    }

    res.json({ received: true });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/payments/me ─────────────────────────────────

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { user } = req as AuthenticatedRequest;

    const { data, error } = await supabaseAdmin
      .from('payments')
      .select('id, amount, currency, status, receipt_url, created_at, bookings ( id, events ( title, event_date ) )')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw ApiError.badRequest(error.message);

    res.json({ data: data || [] });
  } catch (err) {
    next(err);
  }
});

export default router;
