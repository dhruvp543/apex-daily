'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import AuthScreen from '@/components/AuthScreen'
import PlannerTab from '@/components/planner/PlannerTab'
import TradingTab from '@/components/trading/TradingTab'
import WorkoutTab from '@/components/workout/WorkoutTab'

type Tab = 'planner' | 'trading' | 'workout'

const tabs = [
  {
    id: 'planner' as Tab,
    label: 'Planner',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
        <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>
      </svg>
    ),
  },
  {
    id: 'trading' as Tab,
    label: 'Trading',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
        <polyline points="16 7 22 7 22 13"/>
      </svg>
    ),
  },
  {
    id: 'workout' as Tab,
    label: 'Workout',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
        <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
        <line x1="6" y1="1" x2="6" y2="4"/>
        <line x1="10" y1="1" x2="10" y2="4"/>
        <line x1="14" y1="1" x2="14" y2="4"/>
      </svg>
    ),
  },
]

export default function Home() {
  const { user, loading, signOut } = useAuth()
  const [activeTab, setActiveTab] = useState<Tab>('planner')

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="text-center">
          <div className="text-4xl font-display font-bold text-gradient-accent mb-2" style={{ fontFamily: 'var(--font-display)' }}>APEX</div>
          <div className="text-sm text-muted" style={{ color: 'var(--muted)' }}>Loading your workspace…</div>
        </div>
      </div>
    )
  }

  if (!user) return <AuthScreen />

  return (
    <div className="flex flex-col min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <header className="glass sticky top-0 z-40 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-4 py-3 max-w-3xl mx-auto w-full">
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg gradient-accent flex items-center justify-center text-white font-bold text-sm"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              A
            </div>
            <span className="font-bold text-lg" style={{ fontFamily: 'var(--font-display)', color: 'var(--text)' }}>
              APEX
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs hidden sm:block" style={{ color: 'var(--muted)' }}>{user.email}</span>
            <button onClick={signOut} className="btn-ghost text-xs py-1.5 px-3">Sign out</button>
          </div>
        </div>
      </header>

      {/* Tab content */}
      <main className="flex-1 overflow-hidden">
        <div className="max-w-3xl mx-auto w-full h-full">
          {activeTab === 'planner' && <PlannerTab />}
          {activeTab === 'trading' && <TradingTab />}
          {activeTab === 'workout' && <WorkoutTab />}
        </div>
      </main>

      {/* Bottom tab bar */}
      <nav
        className="glass sticky bottom-0 z-40 border-t tab-nav"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex max-w-3xl mx-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex-1 flex flex-col items-center gap-1 py-2.5 px-4 transition-all duration-150"
                style={{ color: active ? 'var(--accent)' : 'var(--muted)' }}
              >
                {tab.icon(active)}
                <span className="text-xs font-medium" style={{ fontFamily: 'var(--font-display)', fontWeight: active ? 700 : 500 }}>
                  {tab.label}
                </span>
                {active && (
                  <div
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full"
                    style={{ background: 'var(--accent)' }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
