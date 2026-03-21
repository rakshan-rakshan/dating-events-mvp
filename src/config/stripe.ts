import Stripe from 'stripe';
import { env } from './env.js';

// Only initialize Stripe if a key is configured
export const stripe = env.STRIPE_SECRET_KEY
  ? new Stripe(env.STRIPE_SECRET_KEY)
    : null;
