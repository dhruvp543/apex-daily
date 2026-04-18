'use client'

import { useState, useEffect, useCallback } from 'react'
import { format } from 'date-fns'
import { supabase, Task, NutritionLog, Meal } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { v4 as uuidv4 } from 'uuid'
import SaveStatus, { SaveStatus as SaveStatusType } from '@/components/ui/SaveStatus'

const today = () => format(new Date(), 'yyyy-MM-dd')

export default function PlannerTab() {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<Task[]>([])
  const [nutrition, setNutrition] = useState<NutritionLog | null>(null)
  const [loading, setLoading] = useState(true)
  const [taskSaveStatus, setTaskSaveStatus] = useState<SaveStatusType>('idle')
  const [nutritionSaveStatus, setNutritionSaveStatus] = useState<SaveStatusType>('idle')
  const [showAddTask, setShowAddTask] = useState(false)
  const [showAddMeal, setShowAddMeal] = useState(false)
  const [newTask, setNewTask] = useState({ title: '', time: '', is_recurring: false })
  const [newMeal, setNewMeal] = useState({ name: '', calories: '', protein: '', time: '' })
  const [activeSection, setActiveSection] = useState<'tasks' | 'nutrition'>('tasks')

  const date = today()

  const loadData = useCallback(async () => {
    if (!user) return
    setLoading(true)

    const [tasksRes, nutritionRes] = await Promise.all([
      supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', date)
        .order('order_index'),
      supabase
        .from('nutrition_logs')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', date)
        .maybeSingle(),
    ])

    if (tasksRes.data) setTasks(tasksRes.data)
    if (nutritionRes.data) setNutrition(nutritionRes.data)
    else {
      // Create default nutrition log
      setNutrition({
        id: uuidv4(),
        user_id: user.id,
        date,
        calorie_target: 2500,
        protein_target: 180,
        calories_consumed: 0,
        protein_consumed: 0,
        meals: [],
        created_at: new Date().toISOString(),
      })
    }
    setLoading(false)
  }, [user, date])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Real-time subscription for tasks
  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel('tasks-changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `user_id=eq.${user.id}`,
      }, () => loadData())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user, loadData])

  const flashStatus = (setter: (s: SaveStatusType) => void, status: SaveStatusType) => {
    setter(status)
    if (status === 'saved') setTimeout(() => setter('idle'), 2000)
  }

  const addTask = async () => {
    if (!user || !newTask.title.trim()) return
    const task: Task = {
      id: uuidv4(),
      user_id: user.id,
      title: newTask.title.trim(),
      time: newTask.time || null,
      completed: false,
      is_recurring: newTask.is_recurring,
      date,
      order_index: tasks.length,
      created_at: new Date().toISOString(),
    }
    setTasks(prev => [...prev, task])
    setShowAddTask(false)
    setNewTask({ title: '', time: '', is_recurring: false })
    flashStatus(setTaskSaveStatus, 'saving')
    const { error } = await supabase.from('tasks').insert(task)
    flashStatus(setTaskSaveStatus, error ? 'error' : 'saved')
  }

  const toggleTask = async (taskId: string) => {
    const task = tasks.find(t => t.id === taskId)
    if (!task) return
    const updated = { ...task, completed: !task.completed }
    setTasks(prev => prev.map(t => t.id === taskId ? updated : t))
    flashStatus(setTaskSaveStatus, 'saving')
    const { error } = await supabase.from('tasks').update({ completed: updated.completed }).eq('id', taskId)
    flashStatus(setTaskSaveStatus, error ? 'error' : 'saved')
  }

  const deleteTask = async (taskId: string) => {
    setTasks(prev => prev.filter(t => t.id !== taskId))
    flashStatus(setTaskSaveStatus, 'saving')
    const { error } = await supabase.from('tasks').delete().eq('id', taskId)
    flashStatus(setTaskSaveStatus, error ? 'error' : 'saved')
  }

  const saveNutritionTargets = async (field: 'calorie_target' | 'protein_target', value: number) => {
    if (!nutrition || !user) return
    const updated = { ...nutrition, [field]: value }
    setNutrition(updated)
    flashStatus(setNutritionSaveStatus, 'saving')
    const { error } = await supabase
      .from('nutrition_logs')
      .upsert({ ...updated, user_id: user.id }, { onConflict: 'user_id,date' })
    flashStatus(setNutritionSaveStatus, error ? 'error' : 'saved')
  }

  const addMeal = async () => {
    if (!nutrition || !user || !newMeal.name.trim()) return
    const meal: Meal = {
      id: uuidv4(),
      name: newMeal.name.trim(),
      calories: parseInt(newMeal.calories) || 0,
      protein: parseInt(newMeal.protein) || 0,
      time: newMeal.time || format(new Date(), 'HH:mm'),
    }
    const updatedMeals = [...(nutrition.meals || []), meal]
    const updated = {
      ...nutrition,
      meals: updatedMeals,
      calories_consumed: updatedMeals.reduce((s, m) => s + m.calories, 0),
      protein_consumed: updatedMeals.reduce((s, m) => s + m.protein, 0),
    }
    setNutrition(updated)
    setShowAddMeal(false)
    setNewMeal({ name: '', calories: '', protein: '', time: '' })
    flashStatus(setNutritionSaveStatus, 'saving')
    const { error } = await supabase
      .from('nutrition_logs')
      .upsert({ ...updated, user_id: user.id }, { onConflict: 'user_id,date' })
    flashStatus(setNutritionSaveStatus, error ? 'error' : 'saved')
  }

  const deleteMeal = async (mealId: string) => {
    if (!nutrition || !user) return
    const updatedMeals = nutrition.meals.filter(m => m.id !== mealId)
    const updated = {
      ...nutrition,
      meals: updatedMeals,
      calories_consumed: updatedMeals.reduce((s, m) => s + m.calories, 0),
      protein_consumed: updatedMeals.reduce((s, m) => s + m.protein, 0),
    }
    setNutrition(updated)
    flashStatus(setNutritionSaveStatus, 'saving')
    const { error } = await supabase
      .from('nutrition_logs')
      .upsert({ ...updated, user_id: user.id }, { onConflict: 'user_id,date' })
    flashStatus(setNutritionSaveStatus, error ? 'error' : 'saved')
  }

  const completedCount = tasks.filter(t => t.completed).length

  if (loading) {
    return (
      <div className="p-4 space-y-3 animate-fade-in">
        {[1,2,3].map(i => <div key={i} className="skeleton h-16 w-full" />)}
      </div>
    )
  }

  return (
    <div className="pb-4 overflow-y-auto h-full animate-fade-in" style={{ maxHeight: 'calc(100vh - 130px)' }}>
      {/* Date header */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--accent)', fontFamily: 'var(--font-display)' }}>
              {format(new Date(), 'EEEE')}
            </p>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
              {format(new Date(), 'MMMM d, yyyy')}
            </h1>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold" style={{ fontFamily: 'var(--font-mono)', color: completedCount === tasks.length && tasks.length > 0 ? 'var(--green)' : 'var(--text)' }}>
              {completedCount}/{tasks.length}
            </div>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>tasks done</div>
          </div>
        </div>

        {/* Section tabs */}
        <div className="flex gap-2 mt-4 p-1 rounded-xl" style={{ background: 'var(--surface)' }}>
          {(['tasks', 'nutrition'] as const).map(s => (
            <button
              key={s}
              onClick={() => setActiveSection(s)}
              className="flex-1 py-2 rounded-lg text-sm font-semibold capitalize transition-all"
              style={{
                background: activeSection === s ? 'var(--accent)' : 'transparent',
                color: activeSection === s ? 'white' : 'var(--muted)',
                fontFamily: 'var(--font-display)',
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {activeSection === 'tasks' && (
        <div className="px-4 space-y-3 mt-2">
          <div className="flex items-center justify-between">
            <SaveStatus status={taskSaveStatus} />
            <button onClick={() => setShowAddTask(true)} className="btn-primary py-2 px-3 text-sm">
              + Add Task
            </button>
          </div>

          {tasks.length === 0 && (
            <div className="text-center py-12" style={{ color: 'var(--muted)' }}>
              <div className="text-4xl mb-3">📋</div>
              <p className="text-sm">No tasks yet. Add your first task!</p>
            </div>
          )}

          {tasks.map((task) => (
            <div
              key={task.id}
              className="apex-card flex items-center gap-3 animate-slide-up"
            >
              <button
                onClick={() => toggleTask(task.id)}
                className="flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all"
                style={{
                  borderColor: task.completed ? 'var(--green)' : 'var(--border)',
                  background: task.completed ? 'var(--green)' : 'transparent',
                }}
              >
                {task.completed && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                )}
              </button>
              <div className="flex-1 min-w-0">
                <p
                  className="text-sm font-medium truncate"
                  style={{
                    color: task.completed ? 'var(--muted)' : 'var(--text)',
                    textDecoration: task.completed ? 'line-through' : 'none',
                  }}
                >
                  {task.title}
                </p>
                {task.time && (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                    {task.time}
                    {task.is_recurring && <span className="ml-2" style={{ color: 'var(--muted)' }}>↻ daily</span>}
                  </p>
                )}
              </div>
              <button
                onClick={() => deleteTask(task.id)}
                className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-all"
                style={{ color: 'var(--muted)' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                </svg>
              </button>
            </div>
          ))}

          {/* Add Task Form */}
          {showAddTask && (
            <div className="apex-card animate-slide-up">
              <h3 className="text-sm font-bold mb-3" style={{ fontFamily: 'var(--font-display)' }}>New Task</h3>
              <div className="space-y-3">
                <div>
                  <label className="apex-label">Task Title</label>
                  <input
                    className="apex-input"
                    placeholder="Wake up, Review notes…"
                    value={newTask.title}
                    onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
                    autoFocus
                    onKeyDown={e => e.key === 'Enter' && addTask()}
                  />
                </div>
                <div>
                  <label className="apex-label">Time (optional)</label>
                  <input
                    type="time"
                    className="apex-input"
                    value={newTask.time}
                    onChange={e => setNewTask(p => ({ ...p, time: e.target.value }))}
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={newTask.is_recurring}
                      onChange={e => setNewTask(p => ({ ...p, is_recurring: e.target.checked }))}
                    />
                    <span className="toggle-slider" />
                  </label>
                  <span className="text-sm" style={{ color: 'var(--text)' }}>Recurring daily</span>
                </label>
                <div className="flex gap-2">
                  <button onClick={addTask} className="btn-primary flex-1 justify-center">Add Task</button>
                  <button onClick={() => setShowAddTask(false)} className="btn-ghost">Cancel</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeSection === 'nutrition' && nutrition && (
        <div className="px-4 mt-2">
          <div className="flex items-center justify-between mb-3">
            <SaveStatus status={nutritionSaveStatus} />
            <button onClick={() => setShowAddMeal(true)} className="btn-primary py-2 px-3 text-sm">
              + Add Meal
            </button>
          </div>

          {/* Targets */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="apex-card">
              <label className="apex-label">Calorie Target</label>
              <input
                type="number"
                className="apex-input text-lg font-bold"
                value={nutrition.calorie_target}
                onChange={e => saveNutritionTargets('calorie_target', parseInt(e.target.value) || 0)}
                style={{ fontFamily: 'var(--font-mono)' }}
              />
            </div>
            <div className="apex-card">
              <label className="apex-label">Protein Target (g)</label>
              <input
                type="number"
                className="apex-input text-lg font-bold"
                value={nutrition.protein_target}
                onChange={e => saveNutritionTargets('protein_target', parseInt(e.target.value) || 0)}
                style={{ fontFamily: 'var(--font-mono)' }}
              />
            </div>
          </div>

          {/* Progress */}
          <div className="apex-card mb-4">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span style={{ color: 'var(--muted)' }}>Calories</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text)' }}>
                    {nutrition.calories_consumed} / {nutrition.calorie_target} kcal
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(100, (nutrition.calories_consumed / nutrition.calorie_target) * 100)}%`,
                      background: nutrition.calories_consumed > nutrition.calorie_target ? 'var(--red)' : 'var(--gold)',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span style={{ color: 'var(--muted)' }}>Protein</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text)' }}>
                    {nutrition.protein_consumed}g / {nutrition.protein_target}g
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill gradient-accent"
                    style={{
                      width: `${Math.min(100, (nutrition.protein_consumed / nutrition.protein_target) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Meals list */}
          <div className="space-y-2">
            {(nutrition.meals || []).length === 0 && !showAddMeal && (
              <div className="text-center py-8" style={{ color: 'var(--muted)' }}>
                <div className="text-3xl mb-2">🥗</div>
                <p className="text-sm">No meals logged yet</p>
              </div>
            )}

            {(nutrition.meals || []).map(meal => (
              <div key={meal.id} className="apex-card flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>{meal.name}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                    {meal.calories} kcal · {meal.protein}g protein
                    {meal.time && <span> · {meal.time}</span>}
                  </p>
                </div>
                <button onClick={() => deleteMeal(meal.id)} style={{ color: 'var(--muted)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  </svg>
                </button>
              </div>
            ))}

            {showAddMeal && (
              <div className="apex-card animate-slide-up">
                <h3 className="text-sm font-bold mb-3" style={{ fontFamily: 'var(--font-display)' }}>Log Meal</h3>
                <div className="space-y-3">
                  <div>
                    <label className="apex-label">Meal Name</label>
                    <input
                      className="apex-input"
                      placeholder="Breakfast, Lunch, Protein shake…"
                      value={newMeal.name}
                      onChange={e => setNewMeal(p => ({ ...p, name: e.target.value }))}
                      autoFocus
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="apex-label">Calories</label>
                      <input type="number" className="apex-input" placeholder="500" value={newMeal.calories} onChange={e => setNewMeal(p => ({ ...p, calories: e.target.value }))} />
                    </div>
                    <div>
                      <label className="apex-label">Protein (g)</label>
                      <input type="number" className="apex-input" placeholder="40" value={newMeal.protein} onChange={e => setNewMeal(p => ({ ...p, protein: e.target.value }))} />
                    </div>
                  </div>
                  <div>
                    <label className="apex-label">Time</label>
                    <input type="time" className="apex-input" value={newMeal.time} onChange={e => setNewMeal(p => ({ ...p, time: e.target.value }))} />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={addMeal} className="btn-primary flex-1 justify-center">Log Meal</button>
                    <button onClick={() => setShowAddMeal(false)} className="btn-ghost">Cancel</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
