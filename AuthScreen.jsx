import { useState } from 'react'
import axios from 'axios'

const field = {
  width: '100%',
  padding: '11px 14px',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid var(--border2)',
  borderRadius: 8,
  color: 'var(--text)',
  fontFamily: 'var(--font-mono)',
  fontSize: 14,
  outline: 'none',
  transition: 'border-color 0.2s',
}

export default function AuthScreen({ onAuth }) {
  const [mode, setMode]     = useState('login')   // login | signup
  const [name, setName]     = useState('')
  const [pass, setPass]     = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError]   = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (mode === 'signup' && pass !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      if (mode === 'signup') {
        await axios.post('/auth/signup', { name, password: pass })
        setMode('login')
        setError('Account created. Please log in.')
        setLoading(false)
        return
      }
      const { data } = await axios.post('/auth/login', { name, password: pass })
      onAuth(data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Something went wrong.')
    }
    setLoading(false)
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', padding: 24,
    }}>
      {/* Background grid */}
      <div style={{
        position: 'fixed', inset: 0, zIndex: 0,
        backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
        pointerEvents: 'none',
      }} />

      <div style={{
        position: 'relative', zIndex: 1,
        width: '100%', maxWidth: 420,
        animation: 'fadeUp 0.5s ease both',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <h1 style={{
            fontFamily: 'var(--font-head)', fontSize: 36,
            fontWeight: 800, letterSpacing: '-0.02em',
            color: 'var(--gold)',
          }}>KAIROS</h1>
          <p style={{ color: 'var(--muted)', fontSize: 12, letterSpacing: '0.2em', marginTop: 4 }}>
            AI INTERVIEW SYSTEM
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--bg2)',
          border: '1px solid var(--border)',
          borderRadius: 16, padding: 32,
        }}>
          {/* Tab switcher */}
          <div style={{
            display: 'flex', gap: 2,
            background: 'var(--bg3)', borderRadius: 10,
            padding: 4, marginBottom: 28,
          }}>
            {['login','signup'].map(m => (
              <button key={m} onClick={() => { setMode(m); setError('') }}
                style={{
                  flex: 1, padding: '8px 0',
                  borderRadius: 8, fontSize: 13,
                  fontWeight: 600, letterSpacing: '0.05em',
                  background: mode === m ? 'var(--gold)' : 'transparent',
                  color: mode === m ? '#09090b' : 'var(--muted)',
                  transition: 'all 0.2s',
                }}>
                {m === 'login' ? 'Log In' : 'Sign Up'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', display: 'block', marginBottom: 6 }}>
                FULL NAME
              </label>
              <input
                style={field} value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                required autoFocus
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', display: 'block', marginBottom: 6 }}>
                PASSWORD
              </label>
              <input
                style={field} type="password" value={pass}
                onChange={e => setPass(e.target.value)}
                placeholder="••••••••" required
              />
            </div>
            {mode === 'signup' && (
              <div>
                <label style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', display: 'block', marginBottom: 6 }}>
                  CONFIRM PASSWORD
                </label>
                <input
                  style={field} type="password" value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  placeholder="••••••••" required
                />
              </div>
            )}

            {error && (
              <p style={{
                fontSize: 12, padding: '8px 12px', borderRadius: 8,
                background: error.includes('created') ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                color: error.includes('created') ? 'var(--success)' : 'var(--danger)',
                border: `1px solid ${error.includes('created') ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
              }}>{error}</p>
            )}

            <button type="submit"
              disabled={loading}
              style={{
                marginTop: 8, padding: '13px 0',
                background: loading ? 'var(--border2)' : 'var(--gold)',
                color: '#09090b', borderRadius: 10,
                fontSize: 14, fontWeight: 700,
                letterSpacing: '0.05em',
                transition: 'all 0.2s',
              }}>
              {loading ? '...' : mode === 'login' ? 'Enter Session' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}