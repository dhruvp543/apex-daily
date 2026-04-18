# APEX DAILY — Complete Setup Guide

> Your daily command center: Planner · Trading Journal · Workout Tracker  
> PWA · Supabase · Next.js · Vercel

---

## What You're Getting

- **Daily Planner** — time-based tasks, recurring routines, nutrition tracking with calorie/protein targets
- **Trading Journal** — full trade entries with LTF/MTF/HTF chart uploads, PnL, RR, analysis, calendar view
- **Workout Tracker** — workout templates, live session tracking with sets/reps/weight logging
- **All data** stored in Supabase (cloud), synced across all your devices in real time
- **PWA** — installable on iPhone (Add to Home Screen) and MacBook (browser install)

---

## STEP 1 — Supabase Setup

### 1.1 Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in (free account is fine)
2. Click **"New Project"**
3. Choose a name (e.g. `apex-daily`), set a strong database password, pick your region
4. Wait ~2 minutes for the project to spin up

### 1.2 Run the Database Schema

1. In your Supabase dashboard, go to **SQL Editor** (left sidebar)
2. Click **"New Query"**
3. Open the file `supabase-schema.sql` from this repo
4. Paste the **entire contents** into the SQL editor
5. Click **"Run"** (or Ctrl+Enter)
6. You should see: `Success. No rows returned` — all tables and policies are created

### 1.3 Enable Email Authentication

1. Go to **Authentication → Providers** in the sidebar
2. Make sure **Email** is enabled (it is by default)
3. Optional: under **Authentication → Email Templates**, customize the confirmation email

### 1.4 Get Your API Keys

1. Go to **Project Settings → API** (gear icon at bottom of sidebar)
2. Copy:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **anon/public key** (long JWT string under "Project API keys")

---

## STEP 2 — Local Setup

### 2.1 Clone and Install

```bash
# Clone the repo (or unzip the project folder)
cd apex-app

# Install dependencies
npm install
```

### 2.2 Create Environment Variables

Create a file called `.env.local` in the project root:

```bash
# Copy the template
cp .env.local.example .env.local
```

Open `.env.local` and fill in your Supabase values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
```

### 2.3 Generate App Icons

```bash
node scripts/generate-icons.js
```

This creates SVG placeholder icons. For the PWA to work properly on iPhone, convert `public/icons/icon-180.svg` and `public/icons/icon-192.svg` to PNG. You can:
- Use [CloudConvert](https://cloudconvert.com/svg-to-png) online
- Or use any image editor (Figma, Photoshop, etc.)

Save them as:
- `public/icons/icon-32.png`
- `public/icons/icon-180.png`
- `public/icons/icon-192.png`
- `public/icons/icon-512.png`

### 2.4 Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

1. Click **"Create Account"** and register with your email
2. Check your email and click the confirmation link (Supabase sends one)
3. Sign in — you're ready to go!

---

## STEP 3 — Deploy to Vercel

### 3.1 Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/apex-daily.git
git push -u origin main
```

### 3.2 Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click **"Add New → Project"**
3. Import your GitHub repo (`apex-daily`)
4. In the **Environment Variables** section, add:
   - `NEXT_PUBLIC_SUPABASE_URL` → your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → your anon key
5. Click **"Deploy"**
6. Wait ~1 minute. Vercel gives you a URL like `https://apex-daily-xyz.vercel.app`

### 3.3 Set Your Production URL in Supabase

1. Go back to Supabase → **Authentication → URL Configuration**
2. Set **Site URL** to your Vercel URL (e.g. `https://apex-daily-xyz.vercel.app`)
3. Add it to **Redirect URLs** as well
4. Click Save

---

## STEP 4 — Install on iPhone (Add to Home Screen)

### Instructions:

1. Open **Safari** on your iPhone (must be Safari, not Chrome)
2. Navigate to your Vercel URL (e.g. `https://apex-daily-xyz.vercel.app`)
3. Sign in to your account
4. Tap the **Share button** (box with arrow pointing up, bottom center of Safari)
5. Scroll down and tap **"Add to Home Screen"**
6. Name it **"Apex Daily"** (or whatever you like)
7. Tap **"Add"**

The app now appears on your home screen like a native app — full screen, no browser UI, dark status bar.

**Important:**
- You must visit the site in Safari (not Chrome/Firefox) for "Add to Home Screen" to work
- Make sure you're signed in before adding, so you don't have to log in again
- The app icon uses your `icon-180.png`

---

## STEP 5 — Install on MacBook (Browser Install)

### Chrome:
1. Open Chrome and visit your Vercel URL
2. Look for the **install icon** (⊕) in the right side of the address bar
3. Click it → **"Install Apex Daily"**
4. The app opens in its own window like a native app

### Safari (macOS):
1. Open Safari and visit your Vercel URL
2. Go to **File → Add to Dock** (macOS Sonoma+)
3. Or use **Share → Add to Dock**

---

## Data Architecture

### Tables in Supabase

| Table | Purpose |
|-------|---------|
| `tasks` | Daily tasks with time, recurrence, completion state |
| `nutrition_logs` | Daily calorie/protein targets + meal list (stored as JSONB) |
| `trades` | Full trade journal entries with image URLs |
| `workouts` | Workout templates (exercises stored as JSONB) |
| `workout_logs` | Daily workout sessions with per-set tracking |

### Storage Bucket

| Bucket | Purpose |
|--------|---------|
| `trade-images` | LTF, MTF, HTF chart screenshots (up to 10MB each, public URLs) |

### Security

- **Row Level Security (RLS)** enabled on all tables — users can only read/write their own data
- **Auth** via Supabase email/password — all data is tied to your account
- **Storage policies** ensure only you can upload/delete your own images

---

## Features Breakdown

### Daily Planner
- Add tasks with optional time and daily recurrence toggle
- Tap the circle to mark complete — saved instantly
- Task count shows your daily progress
- Switch between **Tasks** and **Nutrition** tabs
- Nutrition: set calorie & protein targets (editable), log meals, see progress bars

### Trading Journal
- **List view**: see all trades sorted by date, with P&L colored green/red
- **Calendar view**: month grid showing daily P&L totals — green days, red days
- **New trade**: fill pair, direction, PnL, RR, all 3 analysis fields, upload chart images
- **Detail view**: full breakdown with chart image viewer
- Stats bar: Total P&L, Win Rate, Trade Count

### Workout Tracker
- **Create templates**: name the workout, add exercises with sets/reps/weight/unit
- **Today tab**: start any workout → enter live session
- **Active session**: tap checkboxes to complete sets, edit reps/weight inline
- Progress bar shows sets completed vs total
- Mark workout done — logged to Supabase

---

## Troubleshooting

### "Invalid API key" error
→ Double-check `.env.local` has the correct anon key (not the service role key)

### Email confirmation not arriving
→ Check spam. Or in Supabase → Authentication → turn off "Confirm email" for testing

### Images not uploading
→ Make sure the `trade-images` bucket was created (check the SQL ran successfully)
→ Check Supabase → Storage → you should see a `trade-images` bucket

### App not installable on iPhone
→ Must use Safari. Open the exact Vercel URL, not localhost.

### Data not syncing between devices
→ Make sure both devices are signed in with the same account
→ Real-time is enabled — changes should appear within 1–2 seconds

### White screen on load
→ Check browser console for errors. Usually a missing env var.

---

## Customization Tips

### Change calorie/protein defaults
Edit `PlannerTab.tsx` → the `loadData` function → change `calorie_target: 2500` and `protein_target: 180`

### Add more trade fields
1. Add the column to `supabase-schema.sql` and run the ALTER TABLE
2. Add it to the `Trade` type in `lib/supabase.ts`
3. Add the field to the form in `TradingTab.tsx`

### Change app colors
Edit `app/globals.css` → the `:root` CSS variables block

### Add push notifications
Use Supabase Edge Functions + Web Push API — out of scope for this version but the service worker is already registered

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 (App Router) + React 18 |
| Styling | Tailwind CSS + custom CSS variables |
| Backend/DB | Supabase (PostgreSQL) |
| Auth | Supabase Auth (email/password) |
| Storage | Supabase Storage |
| Real-time | Supabase Realtime (WebSockets) |
| PWA | Web App Manifest + Service Worker |
| Hosting | Vercel |
| Fonts | Syne (display) + DM Sans (body) + JetBrains Mono |

---

Built for daily use. All data yours, forever. 🚀
