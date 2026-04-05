export default function SummaryScreen({ data, onRestart }) {
  const { new_summary, avg_score, topics } = data

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', padding: 24,
    }}>
      <div style={{
        position: 'fixed', inset: 0, zIndex: 0,
        backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
        backgroundSize: '40px 40px', pointerEvents: 'none',
      }} />

      <div style={{
        position: 'relative', zIndex: 1,
        width: '100%', maxWidth: 520,
        animation: 'fadeUp 0.5s ease both',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <span style={{ fontFamily: 'var(--font-head)', fontSize: 11, color: 'var(--muted)', letterSpacing: '0.2em' }}>
            SESSION COMPLETE
          </span>
          <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 32, fontWeight: 800, marginTop: 8 }}>
            Score: <span style={{
              color: avg_score >= 7 ? 'var(--success)' : avg_score >= 4 ? 'var(--gold)' : 'var(--danger)'
            }}>{avg_score ?? '—'}/10</span>
          </h2>
        </div>

        {/* Topics */}
        {topics?.length > 0 && (
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 12, padding: 20, marginBottom: 16,
          }}>
            <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: 12 }}>TOPICS COVERED</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {topics.map(t => (
                <span key={t} style={{
                  padding: '4px 12px', borderRadius: 20,
                  background: 'rgba(201,168,76,0.1)', border: '1px solid rgba(201,168,76,0.2)',
                  fontSize: 12, color: 'var(--gold)',
                }}>{t}</span>
              ))}
            </div>
          </div>
        )}

        {/* Knowledge profile */}
        {new_summary && (
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 12, padding: 20, marginBottom: 24,
          }}>
            <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: 12 }}>
              UPDATED KNOWLEDGE PROFILE
            </p>
            <p style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.8 }}>{new_summary}</p>
          </div>
        )}

        <button onClick={onRestart} style={{
          width: '100%', padding: '14px 0', borderRadius: 12,
          background: 'var(--gold)', color: '#09090b',
          fontFamily: 'var(--font-head)', fontSize: 15, fontWeight: 700,
          letterSpacing: '0.04em',
        }}>
          Start New Session
        </button>
      </div>
    </div>
  )
}