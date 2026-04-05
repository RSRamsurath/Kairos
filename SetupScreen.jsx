import { useState, useRef } from 'react'
import axios from 'axios'

export default function SetupScreen({ user, knowledge, onStart }) {
  const [mode,      setMode]      = useState('medium')
  const [useResume, setUseResume] = useState(false)
  const [topic,     setTopic]     = useState('')
  const [files,     setFiles]     = useState([])
  const [uploading, setUploading] = useState(false)
  const [resumeDone,setResumeDone]= useState(false)
  const [error,     setError]     = useState('')
  const fileRef = useRef()

  async function handleUpload() {
    if (!files.length) return
    setUploading(true)
    setError('')
    const form = new FormData()
    files.forEach(f => form.append('files', f))
    try {
      const { data } = await axios.post('/resume/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setResumeDone(true)
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed.')
    }
    setUploading(false)
  }

  async function handleStart() {
    await axios.post('/session/mode', { mode })
    onStart({ mode, useResume, topic: useResume ? null : topic })
  }

  const canStart = useResume ? resumeDone : topic.trim().length > 0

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

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 480, animation: 'fadeUp 0.4s ease both' }}>

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.2em' }}>KAIROS INTERVIEW</p>
          <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 26, fontWeight: 700, marginTop: 4 }}>
            Welcome, <span style={{ color: 'var(--gold)' }}>{user}</span>
          </h2>
        </div>

        {/* Knowledge profile */}
        {knowledge && (
          <div style={{
            background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.2)',
            borderRadius: 12, padding: '14px 16px', marginBottom: 24,
          }}>
            <p style={{ fontSize: 11, color: 'var(--gold)', letterSpacing: '0.1em', marginBottom: 8 }}>
              YOUR KNOWLEDGE PROFILE
            </p>
            <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.7 }}>{knowledge}</p>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Difficulty */}
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
            <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: 12 }}>DIFFICULTY</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {['easy','medium','hard'].map(m => (
                <button key={m} onClick={() => setMode(m)} style={{
                  flex: 1, padding: '9px 0', borderRadius: 8,
                  fontFamily: 'var(--font-head)', fontSize: 12, fontWeight: 600,
                  letterSpacing: '0.08em', textTransform: 'uppercase',
                  background: mode === m
                    ? m === 'easy'   ? 'rgba(34,197,94,0.2)'
                    : m === 'medium' ? 'rgba(201,168,76,0.2)'
                    :                  'rgba(239,68,68,0.2)'
                    : 'var(--bg3)',
                  color: mode === m
                    ? m === 'easy'   ? 'var(--success)'
                    : m === 'medium' ? 'var(--gold)'
                    :                  'var(--danger)'
                    : 'var(--muted)',
                  border: mode === m
                    ? `1px solid ${m === 'easy' ? 'rgba(34,197,94,0.3)' : m === 'medium' ? 'rgba(201,168,76,0.3)' : 'rgba(239,68,68,0.3)'}`
                    : '1px solid transparent',
                  transition: 'all 0.2s',
                }}>{m}</button>
              ))}
            </div>
          </div>

          {/* Mode toggle */}
          <div style={{ display: 'flex', gap: 8 }}>
            {[false, true].map(r => (
              <button key={String(r)} onClick={() => { setUseResume(r); setResumeDone(false); setFiles([]); setTopic('') }}
                style={{
                  flex: 1, padding: '11px 0', borderRadius: 10,
                  fontFamily: 'var(--font-head)', fontSize: 12, fontWeight: 600, letterSpacing: '0.06em',
                  background: useResume === r ? 'var(--gold)' : 'var(--bg2)',
                  color: useResume === r ? '#09090b' : 'var(--muted)',
                  border: useResume === r ? 'none' : '1px solid var(--border)',
                  transition: 'all 0.2s',
                }}>
                {r ? 'Resume Mode' : 'Manual Topic'}
              </button>
            ))}
          </div>

          {/* Manual topic */}
          {!useResume && (
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
              <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: 10 }}>TOPIC</p>
              <input
                value={topic} onChange={e => setTopic(e.target.value)}
                placeholder="e.g. Python, SQL, System Design..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8,
                  color: 'var(--text)', padding: '10px 14px', width: '100%', fontSize: 14,
                  fontFamily: 'var(--font-mono)', outline: 'none' }}
              />
            </div>
          )}

          {/* Resume upload */}
          {useResume && (
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
              <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: 12 }}>UPLOAD RESUME</p>
              <input ref={fileRef} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.tiff,.bmp"
                style={{ display: 'none' }} onChange={e => setFiles(Array.from(e.target.files))} />
              <button onClick={() => fileRef.current.click()} style={{
                width: '100%', padding: '32px 16px',
                border: '2px dashed var(--border2)', borderRadius: 10,
                background: 'transparent', color: 'var(--muted)',
                fontFamily: 'var(--font-mono)', fontSize: 13, cursor: 'pointer',
                transition: 'border-color 0.2s',
              }}>
                {files.length ? `${files.length} file(s) selected` : 'Click to select PDF / images'}
              </button>
              {files.length > 0 && !resumeDone && (
                <button onClick={handleUpload} disabled={uploading} style={{
                  marginTop: 12, width: '100%', padding: '11px 0',
                  background: uploading ? 'var(--border2)' : 'rgba(201,168,76,0.15)',
                  border: '1px solid rgba(201,168,76,0.3)',
                  borderRadius: 10, color: 'var(--gold)',
                  fontFamily: 'var(--font-head)', fontSize: 13, fontWeight: 600,
                }}>
                  {uploading ? 'Processing OCR + LLaVA...' : 'Process Resume'}
                </button>
              )}
              {resumeDone && (
                <p style={{ marginTop: 10, fontSize: 12, color: 'var(--success)' }}>
                  ✓ Resume processed — model will pick topics automatically
                </p>
              )}
            </div>
          )}

          {error && <p style={{ fontSize: 12, color: 'var(--danger)' }}>{error}</p>}

          <button onClick={handleStart} disabled={!canStart} style={{
            padding: '14px 0', borderRadius: 12,
            background: canStart ? 'var(--gold)' : 'var(--bg3)',
            color: canStart ? '#09090b' : 'var(--muted)',
            fontFamily: 'var(--font-head)', fontSize: 15, fontWeight: 700,
            letterSpacing: '0.04em', transition: 'all 0.2s',
            border: canStart ? 'none' : '1px solid var(--border)',
          }}>
            Begin Interview
          </button>
        </div>
      </div>
    </div>
  )
}