-- ============================================================
-- APEX DAILY — Complete Supabase Schema
-- Run this entire file in: Supabase Dashboard > SQL Editor > New Query
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TASKS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.tasks (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  time          TEXT,
  completed     BOOLEAN NOT NULL DEFAULT false,
  is_recurring  BOOLEAN NOT NULL DEFAULT false,
  date          DATE NOT NULL,
  order_index   INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tasks_user_date_idx ON public.tasks(user_id, date);

-- Row Level Security
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own tasks"
  ON public.tasks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- NUTRITION LOGS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.nutrition_logs (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date                DATE NOT NULL,
  calorie_target      INTEGER NOT NULL DEFAULT 2500,
  protein_target      INTEGER NOT NULL DEFAULT 180,
  calories_consumed   INTEGER NOT NULL DEFAULT 0,
  protein_consumed    INTEGER NOT NULL DEFAULT 0,
  meals               JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, date)
);

CREATE INDEX IF NOT EXISTS nutrition_user_date_idx ON public.nutrition_logs(user_id, date);

ALTER TABLE public.nutrition_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own nutrition logs"
  ON public.nutrition_logs FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- TRADES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.trades (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date          DATE NOT NULL,
  pair          TEXT NOT NULL,
  direction     TEXT NOT NULL CHECK (direction IN ('Long', 'Short')),
  pnl           NUMERIC(12,4) NOT NULL DEFAULT 0,
  rr            NUMERIC(6,2) NOT NULL DEFAULT 0,
  pre_analysis  TEXT NOT NULL DEFAULT '',
  post_notes    TEXT NOT NULL DEFAULT '',
  mistakes      TEXT NOT NULL DEFAULT '',
  image_ltf     TEXT,
  image_mtf     TEXT,
  image_htf     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS trades_user_date_idx ON public.trades(user_id, date);

ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own trades"
  ON public.trades FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- WORKOUTS TABLE (templates)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.workouts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  exercises   JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS workouts_user_idx ON public.workouts(user_id);

ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own workouts"
  ON public.workouts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- WORKOUT LOGS TABLE (daily sessions)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.workout_logs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workout_id      UUID NOT NULL REFERENCES public.workouts(id) ON DELETE CASCADE,
  date            DATE NOT NULL,
  completed       BOOLEAN NOT NULL DEFAULT false,
  exercises_done  JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS workout_logs_user_date_idx ON public.workout_logs(user_id, date);

ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own workout logs"
  ON public.workout_logs FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- SUPABASE STORAGE — Trade Images Bucket
-- Run AFTER creating the tables above
-- ============================================================

-- Create the storage bucket for trade chart images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'trade-images',
  'trade-images',
  true,
  10485760,  -- 10MB max per image
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: users can upload/view/delete their own images
CREATE POLICY "Users can upload their own trade images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'trade-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Trade images are publicly viewable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'trade-images');

CREATE POLICY "Users can delete their own trade images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'trade-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================
-- REALTIME — Enable real-time for all tables
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nutrition_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.trades;
ALTER PUBLICATION supabase_realtime ADD TABLE public.workouts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.workout_logs;

-- ============================================================
-- Done! Your schema is ready.
-- ============================================================
