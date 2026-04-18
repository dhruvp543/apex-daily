'use client'

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface SaveStatusProps {
  status: SaveStatus
  errorMessage?: string
}

export default function SaveStatus({ status, errorMessage }: SaveStatusProps) {
  if (status === 'idle') return null

  const configs = {
    saving: { dot: 'saving', text: 'Saving…', color: 'var(--gold)' },
    saved: { dot: 'saved', text: 'Saved', color: 'var(--green)' },
    error: { dot: 'error', text: errorMessage || 'Save failed', color: 'var(--red)' },
  }

  const config = configs[status]

  return (
    <div
      className="flex items-center gap-1.5 text-xs font-medium animate-fade-in"
      style={{ color: config.color }}
    >
      <span className={`status-dot ${config.dot}`} />
      {config.text}
    </div>
  )
}

export type { SaveStatus }
