/**
 * ModelStatus panel — shows live status of all HF models.
 * Displayed in the Sidebar footer or as a floating panel.
 */
import { useState, useEffect } from 'react'
import { MODELS, checkModelStatus } from '@/lib/ai'
import { colors } from '@/lib/design'

const MODEL_LABELS = {
  STUDIO:    { label: 'Studio Chat',    sub: 'Qwen2.5-72B'      },
  STRATEGY:  { label: 'Strategy',       sub: 'Mixtral-8x22B'    },
  CREATIVES: { label: 'Creatives',      sub: 'Llama-3.1-70B'    },
  ANALYTICS: { label: 'Analytics',      sub: 'DeepSeek-R1'      },
  SCORER:    { label: 'Scorer',         sub: 'BGE-Large'        },
}

const STATUS_DOT = {
  online:  { color: '#10B981', label: 'Online'  },
  loading: { color: '#F59E0B', label: 'Loading' },
  error:   { color: '#EF4444', label: 'Error'   },
  offline: { color: '#64748B', label: 'Offline' },
  unknown: { color: '#94A3B8', label: '—'       },
}

export default function ModelStatus() {
  const [statuses, setStatuses] = useState({})
  const [open,     setOpen]     = useState(false)
  const [checking, setChecking] = useState(false)

  const check = async () => {
    setChecking(true)
    try {
      const s = await checkModelStatus()
      setStatuses(s)
    } catch (e) {
      console.error('Model status check failed:', e)
    }
    setChecking(false)
  }

  // Auto-check on mount (once)
  useEffect(() => { check() }, [])

  const overallHealthy = Object.values(statuses).filter(s => s.status === 'online').length
  const total          = Object.keys(MODEL_LABELS).length

  return (
    <div style={{ position: 'relative' }}>
      {/* Compact status button */}
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          display:        'flex',
          alignItems:     'center',
          gap:            8,
          padding:        '8px 12px',
          borderRadius:   10,
          cursor:         'pointer',
          background:     open ? colors.border : 'transparent',
          border:         `1px solid ${open ? colors.borderLight : 'transparent'}`,
          transition:     'all 0.15s',
          userSelect:     'none',
        }}
        onMouseEnter={e => { e.currentTarget.style.background = colors.border }}
        onMouseLeave={e => { if (!open) e.currentTarget.style.background = 'transparent' }}
      >
        {/* Pulsing dot */}
        <div style={{
          width:        8, height: 8, borderRadius: '50%',
          background:   overallHealthy > 0 ? '#10B981' : '#64748B',
          boxShadow:    overallHealthy > 0 ? '0 0 6px #10B981' : 'none',
          animation:    overallHealthy > 0 ? 'pulse 2s ease-in-out infinite' : 'none',
        }} />
        <span style={{ fontSize: 11, color: colors.textMuted, fontWeight: 500 }}>
          Models {overallHealthy}/{total}
        </span>
      </div>

      {/* Dropdown panel */}
      {open && (
        <div style={{
          position:   'absolute',
          bottom:     '100%',
          left:       0,
          width:      280,
          background: colors.card,
          border:     `1px solid ${colors.border}`,
          borderRadius: 14,
          padding:    16,
          marginBottom: 8,
          boxShadow:  '0 -8px 32px rgba(0,0,0,0.4)',
          zIndex:     200,
        }} className="fadeIn">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: 13, fontWeight: 700, fontFamily: "'Syne',sans-serif" }}>
              Model Status
            </span>
            <button
              onClick={check}
              disabled={checking}
              style={{
                fontSize: 11, color: colors.accent, background: 'none', border: 'none',
                cursor: checking ? 'not-allowed' : 'pointer', opacity: checking ? 0.5 : 1,
              }}
            >
              {checking ? 'Checking…' : 'Refresh'}
            </button>
          </div>

          {Object.entries(MODEL_LABELS).map(([key, { label, sub }]) => {
            const s   = statuses[key]
            const dot = STATUS_DOT[s?.status ?? 'unknown']
            return (
              <div key={key} style={{
                display:       'flex',
                alignItems:    'center',
                gap:           10,
                padding:       '8px 0',
                borderBottom:  `1px solid ${colors.border}`,
              }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: dot.color, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: colors.text }}>{label}</div>
                  <div style={{ fontSize: 10, color: colors.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <span style={{ fontSize: 10, fontWeight: 600, color: dot.color }}>{dot.label}</span>
                  {s?.latency && (
                    <span style={{ fontSize: 10, color: colors.textMuted }}>{s.latency}ms</span>
                  )}
                </div>
              </div>
            )
          })}

          <div style={{ marginTop: 12, fontSize: 11, color: colors.textMuted, lineHeight: 1.5 }}>
            All models served via Hugging Face Inference API.{' '}
            <a href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer"
              style={{ color: colors.accent }}>
              Get API key →
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
