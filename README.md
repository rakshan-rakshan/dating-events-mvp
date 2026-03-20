# Dating Events MVP

Real-world dating events organized through an app. No swiping, no profiles — just curated events where an algorithm matches you with 4 compatible people face-to-face.

## Architecture

**Monolith with clean module boundaries**, ready to extract into microservices when needed.

- **Backend**: Express + TypeScript + Supabase + Stripe
- **Mobile**: React Native (Expo) — iOS-optimized with web support
- **Database**: PostgreSQL via Supabase (cloud, free tier)
- **Payments**: Stripe

## Prerequisites

- Node.js 20+
- npm or yarn
- A Supabase account (free): https://supabase.com
- A Stripe account (test mode): https://dashboard.stripe.com
- Expo CLI: `npm install -g expo-cli` (or use npx)

## Setup (15 minutes)

### 1. Clone and install

```bash
cd dating-app

# Backend
npm install

# Mobile
cd mobile
npm install
cd ..
```

### 2. Create Supabase project

1. Go to https://supabase.com/dashboard and create a new project
2. Wait for it to provision (~2 minutes)
3. Go to **Settings → API** and copy:
   - `Project URL` → this is your `SUPABASE_URL`
   - `anon public` key → this is your `SUPABASE_ANON_KEY`
   - `service_role` key → this is your `SUPABASE_SERVICE_ROLE_KEY`

### 3. Run the database schema

1. Go to **SQL Editor** in your Supabase dashboard
2. Paste the entire contents of `supabase-schema.sql`
3. Click **Run**
4. You should see tables created in the **Table Editor**

### 4. Create Stripe test account

1. Go to https://dashboard.stripe.com/test/apikeys
2. Copy your **Secret key** (`sk_test_...`) → `STRIPE_SECRET_KEY`
3. Copy your **Publishable key** (`pk_test_...`) → `STRIPE_PUBLISHABLE_KEY`
4. For the webhook secret, we'll set that up after the server is running

### 5. Configure environment

```bash
# In the project root
cp .env.example .env
```

Edit `.env` with your actual values:

```env
NODE_ENV=development
PORT=3001
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
STRIPE_SECRET_KEY=sk_test_your_key_here
STRIPE_PUBLISHABLE_KEY=pk_test_your_key_here
STRIPE_WEBHOOK_SECRET=whsec_placeholder
JWT_SECRET=generate_a_random_32_character_string_here
FRONTEND_URL=http://localhost:8081
```

To generate a JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 6. Configure mobile app

Edit `mobile/app.json` and update the `extra` section:

```json
"extra": {
  "apiUrl": "http://localhost:3001",
  "supabaseUrl": "https://YOUR_PROJECT.supabase.co",
  "supabaseAnonKey": "your_anon_key",
  "stripePublishableKey": "pk_test_your_key"
}
```

**Important for iOS simulator**: Replace `localhost` in `apiUrl` with your machine's local IP (e.g., `http://192.168.1.100:3001`). Find it with:
```bash
# macOS
ipconfig getifaddr en0

# Windows
ipconfig
```

### 7. Seed sample events

After the schema is running, go to **SQL Editor** and run:

```sql
-- Insert sample events (venues were already seeded by the schema)
INSERT INTO public.events (
  venue_id, title, description, event_date, door_time, price, currency,
  total_seats, available_seats, age_min, age_max, event_type, status
) VALUES
  (1, 'Wine & Conversation', 'An evening of great wine and even better company. Meet 4 compatible people over 4 rounds.',
   NOW() + INTERVAL '7 days', NOW() + INTERVAL '7 days' - INTERVAL '30 minutes',
   20.00, 'EUR', 24, 24, 25, 40, 'standard', 'booking_open'),

  (2, 'Skyline Cocktail Night', 'Premium rooftop experience with craft cocktails and city views. Meet your matches under the stars.',
   NOW() + INTERVAL '14 days', NOW() + INTERVAL '14 days' - INTERVAL '30 minutes',
   35.00, 'EUR', 32, 32, 25, 45, 'premium', 'booking_open'),

  (3, 'Canal House Dinner Dating', 'Intimate dinner dating by the canals. 4 courses, 4 matches, 1 unforgettable evening.',
   NOW() + INTERVAL '21 days', NOW() + INTERVAL '21 days' - INTERVAL '30 minutes',
   45.00, 'EUR', 20, 20, 28, 50, 'themed', 'booking_open'),

  (1, 'Thursday Social', 'Casual weeknight dating. Low-key, high vibes. Your first drink is on us.',
   NOW() + INTERVAL '3 days', NOW() + INTERVAL '3 days' - INTERVAL '30 minutes',
   15.00, 'EUR', 28, 28, 22, 35, 'standard', 'booking_open');
```

### 8. Start the backend

```bash
# From project root
npm run dev
```

You should see:
```
  ┌─────────────────────────────────────────┐
  │  Dating Events API                      │
  │  Environment: development               │
  │  Port: 3001                             │
  │  Health: http://localhost:3001/health    │
  └─────────────────────────────────────────┘
```

Test it:
```bash
curl http://localhost:3001/health
curl http://localhost:3001/api/v1/events
```

### 9. Start the mobile app

```bash
cd mobile
npx expo start
```

Then:
- Press `i` for iOS simulator
- Press `w` for web browser
- Scan QR code with Expo Go on your phone

### 10. Set up Stripe webhook (for payment confirmation)

For local development, use the Stripe CLI:

```bash
# Install Stripe CLI: https://stripe.com/docs/stripe-cli
stripe listen --forward-to localhost:3001/api/v1/payments/webhook
```

Copy the webhook signing secret it outputs (`whsec_...`) into your `.env` as `STRIPE_WEBHOOK_SECRET`, then restart the backend.

## Project Structure

```
dating-app/
├── src/                          # Backend (Express API)
│   ├── config/                   # Supabase, Stripe, env validation
│   ├── lib/                      # Shared utilities (errors)
│   ├── middleware/                # Auth middleware
│   └── modules/                  # Feature modules
│       ├── auth/routes.ts        # Register, login, refresh
│       ├── profile/routes.ts     # Private profile CRUD
│       ├── event/routes.ts       # Event listing + detail
│       ├── booking/routes.ts     # Book seats, cancel, groups
│       └── payment/routes.ts     # Stripe intents + webhook
├── mobile/                       # React Native (Expo)
│   ├── app/                      # Expo Router pages
│   │   ├── _layout.tsx           # Root layout + auth guard
│   │   ├── index.tsx             # Welcome screen
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   ├── profile-setup.tsx
│   │   ├── (tabs)/               # Tab navigation
│   │   │   ├── events.tsx        # Event list (main screen)
│   │   │   └── dashboard.tsx     # My bookings
│   │   ├── event/[id].tsx        # Event detail
│   │   └── booking/[id].tsx      # Booking + payment
│   └── src/
│       ├── components/           # UI components
│       ├── screens/              # Screen components
│       ├── services/api.ts       # API client
│       ├── store/                # Zustand state
│       └── theme.ts              # Design tokens
├── supabase-schema.sql           # Database schema
├── .env.example                  # Environment template
└── package.json                  # Backend dependencies
```

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/v1/auth/register | No | Create account |
| POST | /api/v1/auth/login | No | Sign in |
| POST | /api/v1/auth/refresh | No | Refresh token |
| GET | /api/v1/profiles/me | Yes | Get my profile |
| POST | /api/v1/profiles | Yes | Create profile |
| PUT | /api/v1/profiles/me | Yes | Update profile |
| GET | /api/v1/events | No | List events (with filters) |
| GET | /api/v1/events/:id | No | Event detail |
| POST | /api/v1/events | Admin | Create event |
| POST | /api/v1/bookings | Yes | Book seats |
| GET | /api/v1/bookings/me | Yes | My bookings |
| GET | /api/v1/bookings/:id | Yes | Booking detail |
| POST | /api/v1/bookings/:id/cancel | Yes | Cancel booking |
| POST | /api/v1/bookings/groups | Yes | Create group |
| GET | /api/v1/bookings/groups/:code | Yes | Get group by invite |
| POST | /api/v1/payments/create-intent | Yes | Create Stripe payment |
| POST | /api/v1/payments/webhook | No | Stripe webhook |
| GET | /api/v1/payments/me | Yes | My payments |

## Deploy to Render (Free)

Your backend deploys to Render's free tier with zero code changes.

### Step 1: Push to GitHub

```bash
cd dating-app
git init
git add .
git commit -m "Stage 1 MVP"
# Create a repo on GitHub, then:
git remote add origin https://github.com/YOUR_USERNAME/dating-events.git
git push -u origin main
```

### Step 2: Create Render service

1. Go to https://dashboard.render.com
2. Click **New → Web Service**
3. Connect your GitHub repo
4. Render auto-detects `render.yaml` and pre-fills settings:
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `node dist/index.js`
5. Click **Create Web Service**

### Step 3: Set environment variables

In Render dashboard → your service → **Environment**:

| Key | Value |
|-----|-------|
| `SUPABASE_URL` | `https://YOUR_PROJECT.supabase.co` |
| `SUPABASE_ANON_KEY` | Your anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service role key |
| `STRIPE_SECRET_KEY` | `sk_test_...` |
| `STRIPE_PUBLISHABLE_KEY` | `pk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | Set after step 4 |
| `FRONTEND_URL` | `https://your-service.onrender.com` |

`JWT_SECRET` is auto-generated by Render from `render.yaml`.

### Step 4: Set up Stripe webhook for production

1. Go to https://dashboard.stripe.com/test/webhooks
2. Click **Add endpoint**
3. URL: `https://your-service.onrender.com/api/v1/payments/webhook`
4. Events: select `payment_intent.succeeded` and `payment_intent.payment_failed`
5. Copy the **Signing secret** → paste as `STRIPE_WEBHOOK_SECRET` in Render

### Step 5: Update mobile app

Edit `mobile/app.json` and change `apiUrl`:

```json
"extra": {
  "apiUrl": "https://your-service.onrender.com"
}
```

### Step 6: Prevent sleep (optional)

Render free tier sleeps after 15min idle. To keep it awake:

1. Go to https://uptimerobot.com (free)
2. Add monitor → HTTP(s)
3. URL: `https://your-service.onrender.com/health`
4. Interval: 5 minutes

Your API now stays awake 24/7 for free.

### Verify deployment

```bash
curl https://your-service.onrender.com/health
# Should return: {"status":"ok", ...}

curl https://your-service.onrender.com/api/v1/events
# Should return your seeded events
```

## What's Next (Stage 2)

After validating Stage 1 with real events:

- **Matching algorithm** — compatibility scoring, pair assignment, round generation
- **Check-in service** — QR scanning, rotation plan delivery
- **Post-event feedback** — yes/no/maybe, mutual match reveal
- **Notifications** — push notifications for booking confirmation, event reminders, matches
- **Admin panel** — Next.js dashboard for event management
