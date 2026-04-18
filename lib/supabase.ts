import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

export type Database = {
  public: {
    Tables: {
      tasks: {
        Row: Task
        Insert: Omit<Task, 'id' | 'created_at'>
        Update: Partial<Omit<Task, 'id' | 'created_at'>>
      }
      nutrition_logs: {
        Row: NutritionLog
        Insert: Omit<NutritionLog, 'id' | 'created_at'>
        Update: Partial<Omit<NutritionLog, 'id' | 'created_at'>>
      }
      trades: {
        Row: Trade
        Insert: Omit<Trade, 'id' | 'created_at'>
        Update: Partial<Omit<Trade, 'id' | 'created_at'>>
      }
      workouts: {
        Row: Workout
        Insert: Omit<Workout, 'id' | 'created_at'>
        Update: Partial<Omit<Workout, 'id' | 'created_at'>>
      }
      workout_logs: {
        Row: WorkoutLog
        Insert: Omit<WorkoutLog, 'id' | 'created_at'>
        Update: Partial<Omit<WorkoutLog, 'id' | 'created_at'>>
      }
    }
  }
}

export interface Task {
  id: string
  user_id: string
  title: string
  time: string | null
  completed: boolean
  is_recurring: boolean
  date: string
  order_index: number
  created_at: string
}

export interface NutritionLog {
  id: string
  user_id: string
  date: string
  calorie_target: number
  protein_target: number
  calories_consumed: number
  protein_consumed: number
  meals: Meal[]
  created_at: string
}

export interface Meal {
  id: string
  name: string
  calories: number
  protein: number
  time: string
}

export interface Trade {
  id: string
  user_id: string
  date: string
  pair: string
  direction: 'Long' | 'Short'
  pnl: number
  rr: number
  pre_analysis: string
  post_notes: string
  mistakes: string
  image_ltf: string | null
  image_mtf: string | null
  image_htf: string | null
  created_at: string
}

export interface Exercise {
  id: string
  name: string
  sets: number
  reps: number
  weight: number
  unit: 'kg' | 'lbs'
}

export interface Workout {
  id: string
  user_id: string
  name: string
  exercises: Exercise[]
  created_at: string
}

export interface WorkoutLog {
  id: string
  user_id: string
  workout_id: string
  date: string
  completed: boolean
  exercises_done: ExerciseLog[]
  created_at: string
}

export interface ExerciseLog {
  exercise_id: string
  name: string
  sets_done: SetLog[]
}

export interface SetLog {
  set_number: number
  reps: number
  weight: number
  completed: boolean
}
