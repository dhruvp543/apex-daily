'use client'

import { useState, useEffect, useCallback } from 'react'
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval } from 'date-fns'
import { supabase, Trade } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { v4 as uuidv4 } from 'uuid'
import SaveStatus, { SaveStatus as SaveStatusType } from '@/components/ui/SaveStatus'

type TradingView = 'list' | 'calendar' | 'new' | 'detail'

export default function TradingTab() {
  const { user } = useAuth()
  const [trades, setTrades] = useState<Trade[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<TradingView>('list')
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatusType>('idle')
  const [calendarDate, setCalendarDate] = useState(new Date())
  const [uploadingImages, setUploadingImages] = useState<Record<string, boolean>>({})

  const [form, setForm] = useState<Partial<Trade>>({
    pair: '',
    direction: 'Long',
    pnl: 0,
    rr: 0,
    date: format(new Date(), 'yyyy-MM-dd'),
    pre_analysis: '',
    post_notes: '',
    mistakes: '',
    image_ltf: null,
    image_mtf: null,
    image_htf: null,
  })

  const loadTrades = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data } = await supabase
      .from('trades')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
    if (data) setTrades(data)
    setLoading(false)
  }, [user])

  useEffect(() => { loadTrades() }, [loadTrades])

  const flashStatus = (status: SaveStatusType) => {
    setSaveStatus(status)
    if (status === 'saved') setTimeout(() => setSaveStatus('idle'), 2000)
  }

  const uploadImage = async (file: File, field: 'image_ltf' | 'image_mtf' | 'image_htf') => {
    if (!user) return null
    setUploadingImages(prev => ({ ...prev, [field]: true }))
    const ext = file.name.split('.').pop()
    const path = `${user.id}/trades/${uuidv4()}.${ext}`
    const { data, error } = await supabase.storage
      .from('trade-images')
      .upload(path, file, { cacheControl: '3600', upsert: false })

    setUploadingImages(prev => ({ ...prev, [field]: false }))
    if (error || !data) return null

    const { data: { publicUrl } } = supabase.storage
      .from('trade-images')
      .getPublicUrl(data.path)
    return publicUrl
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'image_ltf' | 'image_mtf' | 'image_htf') => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = await uploadImage(file, field)
    if (url) setForm(prev => ({ ...prev, [field]: url }))
  }

  const saveTrade = async () => {
    if (!user || !form.pair) return
    flashStatus('saving')

    const trade: Trade = {
      id: selectedTrade?.id || uuidv4(),
      user_id: user.id,
      pair: form.pair!,
      direction: form.direction as 'Long' | 'Short',
      pnl: form.pnl || 0,
      rr: form.rr || 0,
      date: form.date!,
      pre_analysis: form.pre_analysis || '',
      post_notes: form.post_notes || '',
      mistakes: form.mistakes || '',
      image_ltf: form.image_ltf || null,
      image_mtf: form.image_mtf || null,
      image_htf: form.image_htf || null,
      created_at: selectedTrade?.created_at || new Date().toISOString(),
    }

    const { error } = selectedTrade
      ? await supabase.from('trades').update(trade).eq('id', trade.id)
      : await supabase.from('trades').insert(trade)

    flashStatus(error ? 'error' : 'saved')
    if (!error) {
      await loadTrades()
      setView('list')
      setSelectedTrade(null)
    }
  }

  const deleteTrade = async (id: string) => {
    if (!confirm('Delete this trade?')) return
    await supabase.from('trades').delete().eq('id', id)
    setTrades(prev => prev.filter(t => t.id !== id))
    setView('list')
  }

  const openEdit = (trade: Trade) => {
    setSelectedTrade(trade)
    setForm(trade)
    setView('new')
  }

  const openNew = () => {
    setSelectedTrade(null)
    setForm({
      pair: '', direction: 'Long', pnl: 0, rr: 0,
      date: format(new Date(), 'yyyy-MM-dd'),
      pre_analysis: '', post_notes: '', mistakes: '',
      image_ltf: null, image_mtf: null, image_htf: null,
    })
    setView('new')
  }

  // Calendar data
  const daysInMonth = eachDayOfInterval({
    start: startOfMonth(calendarDate),
    end: endOfMonth(calendarDate),
  })

  const tradesByDate = trades.reduce((acc, trade) => {
    const d = trade.date
    if (!acc[d]) acc[d] = { pnl: 0, count: 0 }
    acc[d].pnl += trade.pnl
    acc[d].count++
    return acc
  }, {} as Record<string, { pnl: number; count: number }>)

  const totalPnL = trades.reduce((sum, t) => sum + t.pnl, 0)
  const winRate = trades.length > 0
    ? Math.round((trades.filter(t => t.pnl > 0).length / trades.length) * 100)
    : 0

  if (loading) {
    return (
      <div className="p-4 space-y-3">
        {[1,2,3].map(i => <div key={i} className="skeleton h-20 w-full" />)}
      </div>
    )
  }

  return (
    <div className="pb-4 animate-fade-in" style={{ maxHeight: 'calc(100vh - 130px)', overflowY: 'auto' }}>
      {/* Header */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
              Trading Journal
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>{trades.length} trades logged</p>
          </div>
          <SaveStatus status={saveStatus} />
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { label: 'Total P&L', value: `${totalPnL >= 0 ? '+' : ''}${totalPnL.toFixed(0)}`, color: totalPnL >= 0 ? 'var(--green)' : 'var(--red)' },
            { label: 'Win Rate', value: `${winRate}%`, color: 'var(--accent)' },
            { label: 'Trades', value: trades.length.toString(), color: 'var(--text)' },
          ].map(stat => (
            <div key={stat.label} className="apex-card text-center">
              <div className="text-lg font-bold" style={{ fontFamily: 'var(--font-mono)', color: stat.color }}>{stat.value}</div>
              <div className="text-xs" style={{ color: 'var(--muted)' }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* View toggle */}
        <div className="flex gap-2 p-1 rounded-xl mb-2" style={{ background: 'var(--surface)' }}>
          {(['list', 'calendar'] as const).map(v => (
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
              {v}
            </button>
          ))}
          <button
            onClick={openNew}
            className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
            style={{ background: 'var(--accent)', color: 'white', fontFamily: 'var(--font-display)' }}
          >
            + New
          </button>
        </div>
      </div>

      {/* List View */}
      {view === 'list' && (
        <div className="px-4 space-y-2">
          {trades.length === 0 && (
            <div className="text-center py-12" style={{ color: 'var(--muted)' }}>
              <div className="text-4xl mb-3">📊</div>
              <p className="text-sm">No trades yet. Log your first trade!</p>
            </div>
          )}
          {trades.map(trade => (
            <div key={trade.id} className="apex-card cursor-pointer" onClick={() => { setSelectedTrade(trade); setView('detail') }}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
                      {trade.pair}
                    </span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full font-semibold"
                      style={{
                        background: trade.direction === 'Long' ? 'rgba(0,214,143,0.15)' : 'rgba(255,77,109,0.15)',
                        color: trade.direction === 'Long' ? 'var(--green)' : 'var(--red)',
                      }}
                    >
                      {trade.direction}
                    </span>
                  </div>
                  <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                    {format(parseISO(trade.date), 'MMM d, yyyy')} · RR: {trade.rr}R
                  </p>
                </div>
                <div className="text-right">
                  <div
                    className="text-lg font-bold"
                    style={{ fontFamily: 'var(--font-mono)', color: trade.pnl >= 0 ? 'var(--green)' : 'var(--red)' }}
                  >
                    {trade.pnl >= 0 ? '+' : ''}{trade.pnl.toFixed(2)}
                  </div>
                  {(trade.image_ltf || trade.image_mtf || trade.image_htf) && (
                    <div className="text-xs mt-1" style={{ color: 'var(--accent)' }}>📷 charts</div>
                  )}
                </div>
              </div>
              {trade.pre_analysis && (
                <p className="text-xs mt-2 line-clamp-1" style={{ color: 'var(--muted)' }}>
                  {trade.pre_analysis}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Calendar View */}
      {view === 'calendar' && (
        <div className="px-4">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => setCalendarDate(d => new Date(d.getFullYear(), d.getMonth() - 1))}
              className="btn-ghost py-1.5 px-3"
            >←</button>
            <span className="font-bold" style={{ fontFamily: 'var(--font-display)' }}>
              {format(calendarDate, 'MMMM yyyy')}
            </span>
            <button
              onClick={() => setCalendarDate(d => new Date(d.getFullYear(), d.getMonth() + 1))}
              className="btn-ghost py-1.5 px-3"
            >→</button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
              <div key={d} className="text-center text-xs py-1" style={{ color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {/* Empty cells for first day offset */}
            {Array.from({ length: daysInMonth[0].getDay() }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {daysInMonth.map(day => {
              const dateKey = format(day, 'yyyy-MM-dd')
              const dayData = tradesByDate[dateKey]
              const isToday = dateKey === format(new Date(), 'yyyy-MM-dd')

              return (
                <div
                  key={dateKey}
                  className="aspect-square rounded-lg flex flex-col items-center justify-center text-xs cursor-pointer transition-all"
                  style={{
                    background: dayData
                      ? dayData.pnl >= 0
                        ? 'rgba(0,214,143,0.15)'
                        : 'rgba(255,77,109,0.15)'
                      : isToday
                        ? 'rgba(108,99,255,0.1)'
                        : 'var(--card)',
                    border: `1px solid ${isToday ? 'var(--accent)' : 'var(--border)'}`,
                  }}
                >
                  <span style={{ color: isToday ? 'var(--accent)' : 'var(--muted)' }}>{format(day, 'd')}</span>
                  {dayData && (
                    <span
                      className="text-xs font-bold"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        color: dayData.pnl >= 0 ? 'var(--green)' : 'var(--red)',
                        fontSize: '9px',
                      }}
                    >
                      {dayData.pnl >= 0 ? '+' : ''}{dayData.pnl.toFixed(0)}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Trade Detail View */}
      {view === 'detail' && selectedTrade && (
        <div className="px-4 space-y-3 animate-slide-up">
          <div className="flex items-center justify-between">
            <button onClick={() => setView('list')} className="btn-ghost py-1.5 px-3 text-sm">← Back</button>
            <div className="flex gap-2">
              <button onClick={() => openEdit(selectedTrade)} className="btn-ghost py-1.5 px-3 text-sm">Edit</button>
              <button onClick={() => deleteTrade(selectedTrade.id)} className="btn-danger py-1.5 px-3 text-sm">Delete</button>
            </div>
          </div>

          <div className="apex-card">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
                  {selectedTrade.pair}
                </div>
                <div className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
                  {format(parseISO(selectedTrade.date), 'MMMM d, yyyy')}
                </div>
              </div>
              <div className="text-right">
                <div
                  className="text-3xl font-bold"
                  style={{ fontFamily: 'var(--font-mono)', color: selectedTrade.pnl >= 0 ? 'var(--green)' : 'var(--red)' }}
                >
                  {selectedTrade.pnl >= 0 ? '+' : ''}{selectedTrade.pnl.toFixed(2)}
                </div>
                <div className="text-sm" style={{ color: 'var(--muted)' }}>RR: {selectedTrade.rr}R</div>
              </div>
            </div>
            <span
              className="inline-block text-sm px-3 py-1 rounded-full font-semibold"
              style={{
                background: selectedTrade.direction === 'Long' ? 'rgba(0,214,143,0.15)' : 'rgba(255,77,109,0.15)',
                color: selectedTrade.direction === 'Long' ? 'var(--green)' : 'var(--red)',
              }}
            >
              {selectedTrade.direction}
            </span>
          </div>

          {/* Chart images */}
          {(selectedTrade.image_ltf || selectedTrade.image_mtf || selectedTrade.image_htf) && (
            <div>
              <h3 className="text-sm font-bold mb-2" style={{ fontFamily: 'var(--font-display)', color: 'var(--muted)' }}>CHART IMAGES</h3>
              <div className="grid grid-cols-3 gap-2">
                {['image_ltf', 'image_mtf', 'image_htf'].map((key, i) => {
                  const url = selectedTrade[key as keyof Trade] as string | null
                  return url ? (
                    <div key={key} className="relative rounded-lg overflow-hidden" style={{ aspectRatio: '16/9', background: 'var(--surface)' }}>
                      <img src={url} alt={['LTF', 'MTF', 'HTF'][i]} className="w-full h-full object-cover" />
                      <div
                        className="absolute top-1 left-1 text-xs px-1.5 py-0.5 rounded font-bold"
                        style={{ background: 'rgba(0,0,0,0.7)', color: 'white', fontFamily: 'var(--font-mono)' }}
                      >
                        {['LTF', 'MTF', 'HTF'][i]}
                      </div>
                    </div>
                  ) : null
                })}
              </div>
            </div>
          )}

          {/* Analysis */}
          {[
            { label: 'Pre-Trade Analysis', value: selectedTrade.pre_analysis },
            { label: 'Post-Trade Notes', value: selectedTrade.post_notes },
            { label: 'Mistakes & Improvements', value: selectedTrade.mistakes },
          ].filter(s => s.value).map(section => (
            <div key={section.label} className="apex-card">
              <h3 className="apex-label mb-2">{section.label}</h3>
              <p className="text-sm" style={{ color: 'var(--text)', lineHeight: '1.6' }}>{section.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* New/Edit Trade Form */}
      {view === 'new' && (
        <div className="px-4 space-y-3 animate-slide-up">
          <div className="flex items-center justify-between">
            <button onClick={() => setView('list')} className="btn-ghost py-1.5 px-3 text-sm">← Cancel</button>
            <h2 className="font-bold text-sm" style={{ fontFamily: 'var(--font-display)' }}>
              {selectedTrade ? 'Edit Trade' : 'New Trade'}
            </h2>
            <button onClick={saveTrade} className="btn-primary py-1.5 px-3 text-sm">
              {saveStatus === 'saving' ? 'Saving…' : 'Save'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="apex-label">Pair / Asset</label>
              <input className="apex-input" placeholder="BTC/USD" value={form.pair} onChange={e => setForm(p => ({ ...p, pair: e.target.value }))} />
            </div>
            <div>
              <label className="apex-label">Date</label>
              <input type="date" className="apex-input" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="apex-label">Direction</label>
              <select
                className="apex-input"
                value={form.direction}
                onChange={e => setForm(p => ({ ...p, direction: e.target.value as 'Long' | 'Short' }))}
              >
                <option value="Long">Long</option>
                <option value="Short">Short</option>
              </select>
            </div>
            <div>
              <label className="apex-label">P&L</label>
              <input type="number" step="0.01" className="apex-input" placeholder="0.00" value={form.pnl} onChange={e => setForm(p => ({ ...p, pnl: parseFloat(e.target.value) || 0 }))} />
            </div>
            <div>
              <label className="apex-label">RR</label>
              <input type="number" step="0.1" className="apex-input" placeholder="2.0" value={form.rr} onChange={e => setForm(p => ({ ...p, rr: parseFloat(e.target.value) || 0 }))} />
            </div>
          </div>

          <div>
            <label className="apex-label">Pre-Trade Analysis</label>
            <textarea className="apex-input" placeholder="Why are you taking this trade? Setup, confluence, bias…" value={form.pre_analysis} onChange={e => setForm(p => ({ ...p, pre_analysis: e.target.value }))} />
          </div>

          <div>
            <label className="apex-label">Post-Trade Notes</label>
            <textarea className="apex-input" placeholder="How did it play out? What happened?" value={form.post_notes} onChange={e => setForm(p => ({ ...p, post_notes: e.target.value }))} />
          </div>

          <div>
            <label className="apex-label">Mistakes & Improvements</label>
            <textarea className="apex-input" placeholder="What would you do differently?" value={form.mistakes} onChange={e => setForm(p => ({ ...p, mistakes: e.target.value }))} />
          </div>

          {/* Image uploads */}
          <div>
            <label className="apex-label mb-2">Chart Images</label>
            <div className="grid grid-cols-3 gap-2">
              {(['image_ltf', 'image_mtf', 'image_htf'] as const).map((field, i) => {
                const labels = ['LTF', 'MTF', 'HTF']
                const currentUrl = form[field]
                const isUploading = uploadingImages[field]

                return (
                  <label key={field} className="cursor-pointer">
                    <div
                      className="rounded-lg flex flex-col items-center justify-center transition-all overflow-hidden"
                      style={{
                        aspectRatio: '1',
                        background: currentUrl ? 'transparent' : 'var(--surface)',
                        border: `2px dashed ${currentUrl ? 'transparent' : 'var(--border)'}`,
                      }}
                    >
                      {isUploading ? (
                        <div className="text-xs animate-pulse-soft" style={{ color: 'var(--accent)' }}>Uploading…</div>
                      ) : currentUrl ? (
                        <img src={currentUrl} alt={labels[i]} className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-center p-2">
                          <div className="text-xl mb-1">📷</div>
                          <div className="text-xs font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--muted)' }}>
                            {labels[i]}
                          </div>
                        </div>
                      )}
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={e => handleImageUpload(e, field)}
                    />
                  </label>
                )
              })}
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>Tap to upload chart screenshots</p>
          </div>

          <button onClick={saveTrade} disabled={saveStatus === 'saving'} className="btn-primary w-full justify-center py-3">
            {saveStatus === 'saving' ? 'Saving…' : selectedTrade ? 'Update Trade' : 'Save Trade'}
          </button>
          <SaveStatus status={saveStatus} />
        </div>
      )}
    </div>
  )
}
