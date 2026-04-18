'use client'

import { useState, useEffect, useCallback } from 'react'
import { format } from 'date-fns'
import { supabase, Workout, WorkoutLog, Exercise, ExerciseLog, SetLog } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { v4 as uuidv4 } from 'uuid'
import SaveStatus, { SaveStatus as SaveStatusType } from '@/components/ui/SaveStatus'

type WorkoutView = 'today' | 'library' | 'new-workout' | 'active'

export default function WorkoutTab() {
  const { user } = useAuth()
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [todayLogs, setTodayLogs] = useState<WorkoutLog[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<WorkoutView>('today')
  const [saveStatus, setSaveStatus] = useState<SaveStatusType>('idle')
  const [activeLog, setActiveLog] = useState<WorkoutLog | null>(null)
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null)

  const [newWorkoutForm, setNewWorkoutForm] = useState<{ name: string; exercises: Partial<Exercise>[] }>({
    name: '',
    exercises: [{ name: '', sets: 3, reps: 10, weight: 0, unit: 'kg' }],
  })

  const today = format(new Date(), 'yyyy-MM-dd')

  const loadData = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const [workoutsRes, logsRes] = await Promise.all([
      supabase.from('workouts').select('*').eq('user_id', user.id).order('created_at'),
      supabase.from('workout_logs').select('*').eq('user_id', user.id).eq('date', today),
    ])
    if (workoutsRes.data) setWorkouts(workoutsRes.data)
    if (logsRes.data) setTodayLogs(logsRes.data)
    setLoading(false)
  }, [user, today])

  useEffect(() => { loadData() }, [loadData])

  const flashStatus = (status: SaveStatusType) => {
    setSaveStatus(status)
    if (status === 'saved') setTimeout(() => setSaveStatus('idle'), 2000)
  }

  const startWorkout = async (workout: Workout) => {
    if (!user) return
    const exercisesDone: ExerciseLog[] = workout.exercises.map(ex => ({
      exercise_id: ex.id,
      name: ex.name,
      sets_done: Array.from({ length: ex.sets }, (_, i) => ({
        set_number: i + 1,
        reps: ex.reps,
        weight: ex.weight,
        completed: false,
      })),
    }))

    const log: WorkoutLog = {
      id: uuidv4(),
      user_id: user.id,
      workout_id: workout.id,
      date: today,
      completed: false,
      exercises_done: exercisesDone,
      created_at: new Date().toISOString(),
    }

    setActiveLog(log)
    setActiveWorkout(workout)
    setView('active')

    flashStatus('saving')
    const { error } = await supabase.from('workout_logs').insert(log)
    flashStatus(error ? 'error' : 'saved')
    if (!error) loadData()
  }

  const toggleSet = async (exerciseIdx: number, setIdx: number) => {
    if (!activeLog) return
    const updated = { ...activeLog }
    updated.exercises_done = updated.exercises_done.map((ex, ei) => {
      if (ei !== exerciseIdx) return ex
      return {
        ...ex,
        sets_done: ex.sets_done.map((s, si) =>
          si === setIdx ? { ...s, completed: !s.completed } : s
        ),
      }
    })

    const allCompleted = updated.exercises_done.every(ex =>
      ex.sets_done.every(s => s.completed)
    )
    updated.completed = allCompleted
    setActiveLog(updated)

    flashStatus('saving')
    const { error } = await supabase
      .from('workout_logs')
      .update({ exercises_done: updated.exercises_done, completed: updated.completed })
      .eq('id', updated.id)
    flashStatus(error ? 'error' : 'saved')
  }

  const updateSetValue = async (exerciseIdx: number, setIdx: number, field: 'reps' | 'weight', value: number) => {
    if (!activeLog) return
    const updated = { ...activeLog }
    updated.exercises_done = updated.exercises_done.map((ex, ei) => {
      if (ei !== exerciseIdx) return ex
      return {
        ...ex,
        sets_done: ex.sets_done.map((s, si) =>
          si === setIdx ? { ...s, [field]: value } : s
        ),
      }
    })
    setActiveLog(updated)

    flashStatus('saving')
    const { error } = await supabase
      .from('workout_logs')
      .update({ exercises_done: updated.exercises_done })
      .eq('id', updated.id)
    flashStatus(error ? 'error' : 'saved')
  }

  const saveWorkout = async () => {
    if (!user || !newWorkoutForm.name.trim()) return
    const exercises: Exercise[] = newWorkoutForm.exercises
      .filter(e => e.name?.trim())
      .map(e => ({
        id: uuidv4(),
        name: e.name!.trim(),
        sets: e.sets || 3,
        reps: e.reps || 10,
        weight: e.weight || 0,
        unit: (e.unit as 'kg' | 'lbs') || 'kg',
      }))

    const workout: Workout = {
      id: uuidv4(),
      user_id: user.id,
      name: newWorkoutForm.name.trim(),
      exercises,
      created_at: new Date().toISOString(),
    }

    flashStatus('saving')
    const { error } = await supabase.from('workouts').insert(workout)
    flashStatus(error ? 'error' : 'saved')
    if (!error) {
      await loadData()
      setView('library')
      setNewWorkoutForm({ name: '', exercises: [{ name: '', sets: 3, reps: 10, weight: 0, unit: 'kg' }] })
    }
  }

  const deleteWorkout = async (id: string) => {
    if (!confirm('Delete this workout template?')) return
    await supabase.from('workouts').delete().eq('id', id)
    setWorkouts(prev => prev.filter(w => w.id !== id))
  }

  const addExerciseToForm = () => {
    setNewWorkoutForm(prev => ({
      ...prev,
      exercises: [...prev.exercises, { name: '', sets: 3, reps: 10, weight: 0, unit: 'kg' }],
    }))
  }

  if (loading) {
    return (
      <div className="p-4 space-y-3">
        {[1,2,3].map(i => <div key={i} className="skeleton h-20 w-full" />)}
      </div>
    )
  }

  return (
    <div className="pb-4 animate-fade-in" style={{ maxHeight: 'calc(100vh - 130px)', overflowY: 'auto' }}>
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
            Workout Tracker
          </h1>
          <SaveStatus status={saveStatus} />
        </div>

        <div className="flex gap-2 p-1 rounded-xl mb-2" style={{ background: 'var(--surface)' }}>
          {(['today', 'library'] as const).map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              className="flex-1 py-2 rounded-lg text-sm font-semibold capitalize transition-all"
              style={{
                background: view === v ? 'var(--card)' : 'transparent',
                color: view === v ? 'var(--text)' : 'var(--muted)',
                fontFamily: 'var(--font-display)',
              }}
            >
              {v === 'today' ? "Today" : "Library"}
            </button>
          ))}
          <button
            onClick={() => setView('new-workout')}
            className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
            style={{ background: 'var(--accent)', color: 'white', fontFamily: 'var(--font-display)' }}
          >
            + Create
          </button>
        </div>
      </div>

      {/* Today's Workouts */}
      {view === 'today' && (
        <div className="px-4 space-y-3">
          <p className="text-sm" style={{ color: 'var(--muted)' }}>{format(new Date(), 'EEEE, MMMM d')}</p>

          {todayLogs.length === 0 && workouts.length === 0 && (
            <div className="text-center py-12" style={{ color: 'var(--muted)' }}>
              <div className="text-4xl mb-3">💪</div>
              <p className="text-sm">Create a workout template first, then start it here.</p>
            </div>
          )}

          {todayLogs.length > 0 && (
            <div>
              <h2 className="apex-label mb-2">COMPLETED TODAY</h2>
              {todayLogs.map(log => {
                const workout = workouts.find(w => w.id === log.workout_id)
                const doneCount = log.exercises_done.reduce((s, ex) => s + ex.sets_done.filter(s => s.completed).length, 0)
                const totalCount = log.exercises_done.reduce((s, ex) => s + ex.sets_done.length, 0)
                return (
                  <div key={log.id} className="apex-card mb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm" style={{ fontFamily: 'var(--font-display)' }}>
                          {workout?.name || 'Workout'}
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                          {doneCount}/{totalCount} sets complete
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {log.completed && (
                          <span className="text-xs px-2 py-1 rounded-full font-semibold" style={{ background: 'rgba(0,214,143,0.15)', color: 'var(--green)' }}>
                            ✓ Done
                          </span>
                        )}
                        <button
                          onClick={() => { setActiveLog(log); setActiveWorkout(workout || null); setView('active') }}
                          className="btn-ghost py-1 px-3 text-xs"
                        >
                          {log.completed ? 'View' : 'Continue'}
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 progress-bar">
                      <div
                        className="progress-fill gradient-green"
                        style={{ width: `${totalCount > 0 ? (doneCount / totalCount) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div>
            <h2 className="apex-label mb-2">START A WORKOUT</h2>
            {workouts.map(workout => (
              <div key={workout.id} className="apex-card mb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm" style={{ fontFamily: 'var(--font-display)' }}>{workout.name}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                      {workout.exercises.length} exercises
                    </div>
                  </div>
                  <button
                    onClick={() => startWorkout(workout)}
                    className="btn-primary py-1.5 px-4 text-sm"
                  >
                    Start
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Workout Library */}
      {view === 'library' && (
        <div className="px-4 space-y-3">
          {workouts.length === 0 && (
            <div className="text-center py-12" style={{ color: 'var(--muted)' }}>
              <div className="text-4xl mb-3">🏋️</div>
              <p className="text-sm">No workout templates yet. Create your first one!</p>
            </div>
          )}
          {workouts.map(workout => (
            <div key={workout.id} className="apex-card">
              <div className="flex items-center justify-between mb-2">
                <div className="font-bold" style={{ fontFamily: 'var(--font-display)' }}>{workout.name}</div>
                <button onClick={() => deleteWorkout(workout.id)} className="btn-danger py-1 px-2 text-xs">Delete</button>
              </div>
              <div className="space-y-1">
                {workout.exercises.map(ex => (
                  <div key={ex.id} className="flex items-center justify-between text-sm">
                    <span style={{ color: 'var(--text)' }}>{ex.name}</span>
                    <span style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                      {ex.sets}×{ex.reps} @ {ex.weight}{ex.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create New Workout */}
      {view === 'new-workout' && (
        <div className="px-4 space-y-3 animate-slide-up">
          <div className="flex items-center justify-between">
            <button onClick={() => setView('library')} className="btn-ghost py-1.5 px-3 text-sm">← Cancel</button>
            <h2 className="font-bold text-sm" style={{ fontFamily: 'var(--font-display)' }}>New Workout Template</h2>
            <button onClick={saveWorkout} className="btn-primary py-1.5 px-3 text-sm">Save</button>
          </div>

          <div>
            <label className="apex-label">Workout Name</label>
            <input
              className="apex-input"
              placeholder="Push Day, Full Body, Legs…"
              value={newWorkoutForm.name}
              onChange={e => setNewWorkoutForm(p => ({ ...p, name: e.target.value }))}
            />
          </div>

          <h3 className="apex-label mt-4">EXERCISES</h3>

          {newWorkoutForm.exercises.map((ex, i) => (
            <div key={i} className="apex-card space-y-2">
              <div className="flex items-center gap-2">
                <div className="text-xs font-bold rounded px-2 py-0.5" style={{ background: 'var(--accent)', color: 'white', fontFamily: 'var(--font-display)' }}>
                  {i + 1}
                </div>
                <input
                  className="apex-input flex-1"
                  placeholder="Exercise name"
                  value={ex.name || ''}
                  onChange={e => {
                    const updated = [...newWorkoutForm.exercises]
                    updated[i] = { ...updated[i], name: e.target.value }
                    setNewWorkoutForm(p => ({ ...p, exercises: updated }))
                  }}
                />
                {newWorkoutForm.exercises.length > 1 && (
                  <button
                    onClick={() => setNewWorkoutForm(p => ({ ...p, exercises: p.exercises.filter((_, idx) => idx !== i) }))}
                    style={{ color: 'var(--red)' }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Sets', field: 'sets' as const },
                  { label: 'Reps', field: 'reps' as const },
                  { label: 'Weight', field: 'weight' as const },
                ].map(({ label, field }) => (
                  <div key={field}>
                    <label className="apex-label" style={{ fontSize: '9px' }}>{label}</label>
                    <input
                      type="number"
                      className="apex-input"
                      value={ex[field] || 0}
                      onChange={e => {
                        const updated = [...newWorkoutForm.exercises]
                        updated[i] = { ...updated[i], [field]: parseFloat(e.target.value) || 0 }
                        setNewWorkoutForm(p => ({ ...p, exercises: updated }))
                      }}
                    />
                  </div>
                ))}
                <div>
                  <label className="apex-label" style={{ fontSize: '9px' }}>Unit</label>
                  <select
                    className="apex-input"
                    value={ex.unit || 'kg'}
                    onChange={e => {
                      const updated = [...newWorkoutForm.exercises]
                      updated[i] = { ...updated[i], unit: e.target.value as 'kg' | 'lbs' }
                      setNewWorkoutForm(p => ({ ...p, exercises: updated }))
                    }}
                  >
                    <option value="kg">kg</option>
                    <option value="lbs">lbs</option>
                  </select>
                </div>
              </div>
            </div>
          ))}

          <button onClick={addExerciseToForm} className="btn-ghost w-full py-2.5 border-dashed">
            + Add Exercise
          </button>
          <button onClick={saveWorkout} disabled={saveStatus === 'saving'} className="btn-primary w-full justify-center py-3">
            {saveStatus === 'saving' ? 'Saving…' : 'Save Workout Template'}
          </button>
          <SaveStatus status={saveStatus} />
        </div>
      )}

      {/* Active Workout Session */}
      {view === 'active' && activeLog && (
        <div className="px-4 space-y-3 animate-slide-up">
          <div className="flex items-center justify-between">
            <button onClick={() => { setView('today'); loadData() }} className="btn-ghost py-1.5 px-3 text-sm">← Done</button>
            <div>
              <h2 className="font-bold text-sm text-center" style={{ fontFamily: 'var(--font-display)' }}>
                {activeWorkout?.name}
              </h2>
              {activeLog.completed && (
                <div className="text-xs text-center" style={{ color: 'var(--green)' }}>✓ Workout Complete!</div>
              )}
            </div>
            <SaveStatus status={saveStatus} />
          </div>

          {activeLog.exercises_done.map((ex, ei) => (
            <div key={ex.exercise_id} className="apex-card">
              <h3 className="font-bold text-sm mb-3" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
                {ex.name}
              </h3>
              <div className="space-y-2">
                {/* Column headers */}
                <div className="grid grid-cols-4 gap-2 text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
                  <span>SET</span>
                  <span>REPS</span>
                  <span>WEIGHT</span>
                  <span>DONE</span>
                </div>
                {ex.sets_done.map((set, si) => (
                  <div key={si} className="grid grid-cols-4 gap-2 items-center">
                    <div
                      className="text-sm font-bold"
                      style={{ fontFamily: 'var(--font-mono)', color: set.completed ? 'var(--green)' : 'var(--muted)' }}
                    >
                      {set.set_number}
                    </div>
                    <input
                      type="number"
                      className="apex-input py-1 text-sm"
                      value={set.reps}
                      onChange={e => updateSetValue(ei, si, 'reps', parseInt(e.target.value) || 0)}
                    />
                    <input
                      type="number"
                      className="apex-input py-1 text-sm"
                      value={set.weight}
                      onChange={e => updateSetValue(ei, si, 'weight', parseFloat(e.target.value) || 0)}
                    />
                    <button
                      onClick={() => toggleSet(ei, si)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center transition-all mx-auto"
                      style={{
                        background: set.completed ? 'var(--green)' : 'var(--border)',
                      }}
                    >
                      {set.completed && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
