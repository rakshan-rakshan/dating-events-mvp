-- ============================================================
-- DATING EVENTS MVP — Stage 1 Database Schema
-- Supabase (PostgreSQL)
-- Follows ECC postgres-patterns: bigint IDs, timestamptz,
-- text (not varchar), numeric for money, composite indexes
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── USERS (managed by Supabase Auth, extended here) ─────────

CREATE TABLE public.users (
  id            uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         text UNIQUE NOT NULL,
  phone         text,
  full_name     text NOT NULL,
  avatar_url    text,
  role          text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'venue_owner')),
  is_verified   boolean NOT NULL DEFAULT false,
  is_active     boolean NOT NULL DEFAULT true,
  no_show_count integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_email ON public.users (email);
CREATE INDEX idx_users_active ON public.users (is_active) WHERE is_active = true;

-- ── PROFILES (private, used only by matching algorithm) ─────

CREATE TABLE public.profiles (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id             uuid UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  age                 integer NOT NULL CHECK (age >= 18 AND age <= 100),
  gender              text NOT NULL CHECK (gender IN ('male', 'female', 'non_binary', 'other')),
  gender_preference   text[] NOT NULL DEFAULT '{}',
  city                text NOT NULL,
  languages           text[] NOT NULL DEFAULT '{}',
  relationship_goal   text CHECK (relationship_goal IN ('casual', 'long_term', 'open')),
  age_pref_min        integer NOT NULL DEFAULT 18,
  age_pref_max        integer NOT NULL DEFAULT 99,
  interests           text[] NOT NULL DEFAULT '{}',
  smoking             text CHECK (smoking IN ('yes', 'no', 'occasional', null)),
  alcohol             text CHECK (alcohol IN ('yes', 'no', 'social', null)),
  children            text CHECK (children IN ('has', 'wants', 'no', 'open', null)),
  education           text,
  social_energy       text CHECK (social_energy IN ('introvert', 'extrovert', 'ambivert', null)),
  bio                 text,
  profile_complete    boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_user ON public.profiles (user_id);
CREATE INDEX idx_profiles_city_gender ON public.profiles (city, gender) WHERE profile_complete = true;

-- ── VENUES ──────────────────────────────────────────────────

CREATE TABLE public.venues (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name            text NOT NULL,
  address         text NOT NULL,
  city            text NOT NULL,
  latitude        numeric(10, 7),
  longitude       numeric(10, 7),
  capacity        integer NOT NULL,
  description     text,
  image_url       text,
  contact_email   text,
  contact_phone   text,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_venues_city ON public.venues (city) WHERE is_active = true;

-- ── EVENTS ──────────────────────────────────────────────────

CREATE TABLE public.events (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venue_id          bigint NOT NULL REFERENCES public.venues(id),
  title             text NOT NULL,
  description       text,
  event_date        timestamptz NOT NULL,
  door_time         timestamptz NOT NULL,
  end_time          timestamptz,
  price             numeric(10, 2) NOT NULL,
  currency          text NOT NULL DEFAULT 'EUR',
  total_seats       integer NOT NULL CHECK (total_seats >= 16 AND total_seats <= 48),
  available_seats   integer NOT NULL,
  age_min           integer DEFAULT 18,
  age_max           integer DEFAULT 99,
  drink_included    text DEFAULT 'one drink',
  rounds            integer NOT NULL DEFAULT 4,
  round_duration    integer NOT NULL DEFAULT 15,
  event_type        text NOT NULL DEFAULT 'standard' CHECK (event_type IN ('standard', 'premium', 'themed')),
  status            text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'booking_open', 'booking_closed', 'active', 'completed', 'cancelled')),
  image_url         text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seats_check CHECK (available_seats >= 0 AND available_seats <= total_seats)
);

CREATE INDEX idx_events_status_date ON public.events (status, event_date) WHERE status IN ('published', 'booking_open');
CREATE INDEX idx_events_venue ON public.events (venue_id);

-- ── BOOKINGS ────────────────────────────────────────────────

CREATE TABLE public.bookings (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES public.users(id),
  event_id        bigint NOT NULL REFERENCES public.events(id),
  group_id        bigint,
  seat_count      integer NOT NULL DEFAULT 1 CHECK (seat_count >= 1 AND seat_count <= 4),
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show')),
  qr_code         text,
  total_amount    numeric(10, 2) NOT NULL,
  currency        text NOT NULL DEFAULT 'EUR',
  cancelled_at    timestamptz,
  checked_in_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_event UNIQUE (user_id, event_id)
);

CREATE INDEX idx_bookings_user ON public.bookings (user_id);
CREATE INDEX idx_bookings_event_status ON public.bookings (event_id, status);
CREATE INDEX idx_bookings_group ON public.bookings (group_id) WHERE group_id IS NOT NULL;

-- ── BOOKING GROUPS (friends attending together) ─────────────

CREATE TABLE public.booking_groups (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id        bigint NOT NULL REFERENCES public.events(id),
  created_by      uuid NOT NULL REFERENCES public.users(id),
  invite_code     text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(6), 'hex'),
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_booking_groups_event ON public.booking_groups (event_id);
CREATE INDEX idx_booking_groups_code ON public.booking_groups (invite_code);

-- ── PAYMENTS ────────────────────────────────────────────────

CREATE TABLE public.payments (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id            bigint NOT NULL REFERENCES public.bookings(id),
  user_id               uuid NOT NULL REFERENCES public.users(id),
  stripe_payment_intent text UNIQUE,
  stripe_customer_id    text,
  amount                numeric(10, 2) NOT NULL,
  currency              text NOT NULL DEFAULT 'EUR',
  status                text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'succeeded', 'failed', 'refunded', 'partially_refunded')),
  refund_amount         numeric(10, 2),
  refund_reason         text,
  receipt_url           text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_booking ON public.payments (booking_id);
CREATE INDEX idx_payments_user ON public.payments (user_id);
CREATE INDEX idx_payments_stripe ON public.payments (stripe_payment_intent) WHERE stripe_payment_intent IS NOT NULL;

-- ── WAITLIST ────────────────────────────────────────────────

CREATE TABLE public.waitlist (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES public.users(id),
  event_id    bigint NOT NULL REFERENCES public.events(id),
  position    integer NOT NULL,
  status      text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'promoted', 'expired')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unique_waitlist_entry UNIQUE (user_id, event_id)
);

CREATE INDEX idx_waitlist_event_position ON public.waitlist (event_id, position) WHERE status = 'waiting';

-- ── FUNCTIONS ───────────────────────────────────────────────

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
CREATE TRIGGER trg_users_updated BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_venues_updated BEFORE UPDATE ON public.venues FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_events_updated BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_bookings_updated BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_payments_updated BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Atomic seat decrement (prevents race conditions)
CREATE OR REPLACE FUNCTION decrement_seats(p_event_id bigint, p_count integer DEFAULT 1)
RETURNS boolean AS $$
DECLARE
  rows_affected integer;
BEGIN
  UPDATE public.events
  SET available_seats = available_seats - p_count
  WHERE id = p_event_id
    AND available_seats >= p_count
    AND status = 'booking_open';
  GET DIAGNOSTICS rows_affected = ROW_COUNT;
  RETURN rows_affected > 0;
END;
$$ LANGUAGE plpgsql;

-- Atomic seat increment (on cancellation)
CREATE OR REPLACE FUNCTION increment_seats(p_event_id bigint, p_count integer DEFAULT 1)
RETURNS void AS $$
BEGIN
  UPDATE public.events
  SET available_seats = available_seats + p_count
  WHERE id = p_event_id;
END;
$$ LANGUAGE plpgsql;

-- ── ROW LEVEL SECURITY ─────────────────────────────────────

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Users can read/update only their own data
CREATE POLICY users_select ON public.users FOR SELECT USING ((SELECT auth.uid()) = id);
CREATE POLICY users_update ON public.users FOR UPDATE USING ((SELECT auth.uid()) = id);

-- Profiles: users own their profile
CREATE POLICY profiles_select ON public.profiles FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_insert ON public.profiles FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_update ON public.profiles FOR UPDATE USING ((SELECT auth.uid()) = user_id);

-- Events: anyone authenticated can read published events
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_select ON public.events FOR SELECT USING (status IN ('published', 'booking_open', 'active', 'completed'));

-- Venues: anyone authenticated can read active venues
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
CREATE POLICY venues_select ON public.venues FOR SELECT USING (is_active = true);

-- Bookings: users see their own bookings
CREATE POLICY bookings_select ON public.bookings FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY bookings_insert ON public.bookings FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);

-- Payments: users see their own payments
CREATE POLICY payments_select ON public.payments FOR SELECT USING ((SELECT auth.uid()) = user_id);

-- Waitlist: users see their own entries
CREATE POLICY waitlist_select ON public.waitlist FOR SELECT USING ((SELECT auth.uid()) = user_id);

-- ── SEED DATA (sample venue + event for dev) ────────────────

INSERT INTO public.venues (name, address, city, capacity, description) VALUES
  ('The Wine Cellar', 'Rue du Marché 42', 'Brussels', 32, 'Cozy wine bar with private event space'),
  ('Skyline Rooftop', 'Meir 85', 'Antwerp', 40, 'Rooftop cocktail bar with city views'),
  ('Canal House', 'Herengracht 120', 'Amsterdam', 28, 'Intimate canal-side restaurant');
