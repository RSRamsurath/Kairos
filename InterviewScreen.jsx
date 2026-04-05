import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import AnimationPlayer from './Animationss'

export default function InterviewScreen({ config, onEnd }) {
  const [status,      setStatus]      = useState('idle')
  const [topic,       setTopic]       = useState('')
  const [question,    setQuestion]    = useState('')
  const [insertedId,  setInsertedId]  = useState(null)
  const [transcript,  setTranscript]  = useState('')
  const [feedback,    setFeedback]    = useState(null)
  const [score,       setScore]       = useState(null)
  const [log,         setLog]         = useState([])
  const [recording,   setRecording]   = useState(false)
  const [processing,  setProcessing]  = useState(false)
  const [ending,      setEnding]      = useState(false)
  const [error,       setError]       = useState('')

  const recognitionRef = useRef(null)
  const pollRef        = useRef(null)

  // ── Poll backend status for animation state ─────────────────────
  useEffect(() => {
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await axios.get('/status')
        if (!recording && !processing) setStatus(data.status)
      } catch {}
    }, 800)
    return () => clearInterval(pollRef.current)
  }, [recording, processing])

  // ── Start first question on mount ───────────────────────────────
  useEffect(() => {
    loadNextQuestion()
  }, [])

  async function loadNextQuestion() {
    setFeedback(null)
    setScore(null)
    setTranscript('')
    setError('')
    try {
      const payload = config.useResume ? {} : { topic: config.topic }
      const { data } = await axios.post('/interview/start', payload)
      setTopic(data.topic)
      setQuestion(data.question)
      setInsertedId(data.inserted_id)
      setStatus('speaking')
    } catch (err) {
      setError('Failed to load question.')
    }
  }

  // ── Web Speech API recording ────────────────────────────────────
  function startRecording() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setError('Your browser does not support speech recognition. Use Chrome.')
      return
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.continuous     = true
    rec.interimResults = true
    rec.lang           = 'en-US'

    rec.onresult = (e) => {
      let full = ''
      for (let i = 0; i < e.results.length; i++) {
        full += e.results[i][0].transcript
      }
      setTranscript(full)
    }
    rec.onerror = () => setError('Microphone error.')

    rec.start()
    recognitionRef.current = rec
    setRecording(true)
    setStatus('listening')
    axios.post('/status/listening')
  }

  function stopRecording() {
    recognitionRef.current?.stop()
    setRecording(false)
    setStatus('idle')
    axios.post('/status/idle')
  }

  async function submitAnswer(skip = false) {
    setProcessing(true)
    setError('')
    try {
      const { data } = await axios.post('/interview/answer', {
        topic, question, inserted_id: insertedId,
        answer: skip ? '' : transcript,
        skip,
      })
      setScore(data.score)
      setFeedback(data.feedback)
      setLog(prev => [...prev, { topic, question, answer: skip ? 'Skipped' : transcript, score: data.score, feedback: data.feedback }])
    } catch (err) {
      setError('Failed to submit answer.')
    }
    setProcessing(false)
  }

  async function endSession() {
    setEnding(true)
    try {
      const { data } = await axios.post('/interview/end')
      onEnd(data)
    } catch {
      onEnd({})
    }
  }

  const canSubmit = transcript.trim().length > 0 && !processing

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      padding: '24px 20px', maxWidth: 900, margin: '0 auto', gap: 24,
    }}>

      {/* Header bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid var(--border)', paddingBottom: 16,
      }}>
        <span style={{ fontFamily: 'var(--font-head)', fontWeight: 700, color: 'var(--gold)', fontSize: 18 }}>
          KAIROS
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{
            fontSize: 11, letterSpacing: '0.1em', padding: '4px 10px',
            borderRadius: 20, border: '1px solid var(--border2)', color: 'var(--muted)',
          }}>
            {config.mode.toUpperCase()}
          </span>
          <button onClick={endSession} disabled={ending} style={{
            padding: '7px 16px', borderRadius: 8,
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
            color: 'var(--danger)', fontFamily: 'var(--font-head)',
            fontSize: 12, fontWeight: 600, letterSpacing: '0.06em',
          }}>
            {ending ? 'Ending...' : 'End Session'}
          </button>
        </div>
      </div>

      {/* Main layout */}
      <div style={{ display: 'flex', gap: 28, flex: 1, alignItems: 'flex-start' }}>

        {/* Left — Animation */}
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
          width: 280, flexShrink: 0,
        }}>
          <AnimationPlayer status={status} />

          {/* Topic badge */}
          {topic && (
            <div style={{
              padding: '6px 16px', borderRadius: 20,
              background: 'rgba(201,168,76,0.1)',
              border: '1px solid rgba(201,168,76,0.25)',
              fontSize: 12, color: 'var(--gold)', fontWeight: 600,
              letterSpacing: '0.06em', textAlign: 'center',
            }}>
              {topic}
            </div>
          )}

          {/* Session count */}
          <p style={{ fontSize: 11, color: 'var(--muted)' }}>
            {log.length} question{log.length !== 1 ? 's' : ''} answered
          </p>
        </div>

        {/* Right — Question + Answer */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Question card */}
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 14, padding: 24,
            animation: 'fadeUp 0.3s ease both',
          }}>
            <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: 10 }}>
              INTERVIEWER
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.7, color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>
              {question || (
                <span style={{ color: 'var(--muted)', animation: 'blink 1.2s infinite' }}>
                  Loading question...
                </span>
              )}
            </p>
          </div>

          {/* Score / Feedback after submit */}
          {feedback !== null && (
            <div style={{
              background: score >= 7 ? 'rgba(34,197,94,0.06)' : score >= 4 ? 'rgba(201,168,76,0.06)' : 'rgba(239,68,68,0.06)',
              border: `1px solid ${score >= 7 ? 'rgba(34,197,94,0.2)' : score >= 4 ? 'rgba(201,168,76,0.2)' : 'rgba(239,68,68,0.2)'}`,
              borderRadius: 12, padding: 18,
              animation: 'fadeUp 0.3s ease both',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <span style={{
                  fontFamily: 'var(--font-head)', fontSize: 24, fontWeight: 800,
                  color: score >= 7 ? 'var(--success)' : score >= 4 ? 'var(--gold)' : 'var(--danger)',
                }}>
                  {score}/10
                </span>
                <div style={{ width: '100%', height: 4, background: 'var(--bg3)', borderRadius: 2 }}>
                  <div style={{
                    height: '100%', borderRadius: 2,
                    width: `${score * 10}%`,
                    background: score >= 7 ? 'var(--success)' : score >= 4 ? 'var(--gold)' : 'var(--danger)',
                    transition: 'width 0.6s ease',
                  }} />
                </div>
              </div>
              <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>{feedback}</p>
            </div>
          )}

          {/* Transcript area */}
          <div style={{
            background: 'var(--bg2)', border: `1px solid ${recording ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
            borderRadius: 14, padding: 20, minHeight: 100,
            transition: 'border-color 0.3s',
          }}>
            <p style={{ fontSize: 11, color: recording ? 'var(--success)' : 'var(--muted)', letterSpacing: '0.1em', marginBottom: 10 }}>
              {recording ? '● RECORDING' : 'YOUR ANSWER'}
            </p>
            <p style={{
              fontSize: 14, lineHeight: 1.7,
              color: transcript ? 'var(--text)' : 'var(--muted)',
              minHeight: 48,
            }}>
              {transcript || (recording ? (
                <span style={{ animation: 'blink 1s infinite' }}>listening...</span>
              ) : 'Press Record to speak your answer')}
            </p>
          </div>

          {/* Controls */}
          <div style={{ display: 'flex', gap: 10 }}>
            {!recording ? (
              <button onClick={startRecording} disabled={!!feedback || processing}
                style={{
                  flex: 1, padding: '13px 0', borderRadius: 10,
                  background: feedback ? 'var(--bg3)' : 'rgba(34,197,94,0.12)',
                  border: '1px solid rgba(34,197,94,0.3)',
                  color: feedback ? 'var(--muted)' : 'var(--success)',
                  fontFamily: 'var(--font-head)', fontSize: 13, fontWeight: 600,
                }}>
                ● Record
              </button>
            ) : (
              <button onClick={stopRecording}
                style={{
                  flex: 1, padding: '13px 0', borderRadius: 10,
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(239,68,68,0.3)',
                  color: 'var(--danger)',
                  fontFamily: 'var(--font-head)', fontSize: 13, fontWeight: 600,
                }}>
                ■ Stop
              </button>
            )}

            <button onClick={() => submitAnswer(false)} disabled={!canSubmit || !!feedback}
              style={{
                flex: 1, padding: '13px 0', borderRadius: 10,
                background: canSubmit && !feedback ? 'var(--gold)' : 'var(--bg3)',
                color: canSubmit && !feedback ? '#09090b' : 'var(--muted)',
                fontFamily: 'var(--font-head)', fontSize: 13, fontWeight: 700,
                border: canSubmit && !feedback ? 'none' : '1px solid var(--border)',
                transition: 'all 0.2s',
              }}>
              {processing ? 'Evaluating...' : 'Submit'}
            </button>

            <button onClick={() => submitAnswer(true)} disabled={!!feedback || processing}
              style={{
                padding: '13px 20px', borderRadius: 10,
                background: 'var(--bg3)', border: '1px solid var(--border)',
                color: 'var(--muted)', fontFamily: 'var(--font-head)',
                fontSize: 12, fontWeight: 600,
              }}>
              Skip
            </button>
          </div>

          {/* Next question button */}
          {feedback !== null && (
            <button onClick={loadNextQuestion} style={{
              padding: '13px 0', borderRadius: 10,
              background: 'var(--bg2)', border: '1px solid var(--border2)',
              color: 'var(--gold)', fontFamily: 'var(--font-head)',
              fontSize: 13, fontWeight: 600, letterSpacing: '0.06em',
              animation: 'fadeUp 0.3s ease both',
            }}>
              Next Question →
            </button>
          )}

          {error && <p style={{ fontSize: 12, color: 'var(--danger)' }}>{error}</p>}
        </div>
      </div>

      {/* Session log */}
      {log.length > 0 && (
        <div style={{
          borderTop: '1px solid var(--border)', paddingTop: 24,
        }}>
          <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: 14 }}>
            SESSION LOG
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {log.map((item, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 14,
                background: 'var(--bg2)', border: '1px solid var(--border)',
                borderRadius: 10, padding: '10px 16px', fontSize: 12,
              }}>
                <span style={{
                  fontFamily: 'var(--font-head)', fontWeight: 700, fontSize: 14,
                  color: item.score >= 7 ? 'var(--success)' : item.score >= 4 ? 'var(--gold)' : 'var(--danger)',
                  minWidth: 32,
                }}>
                  {item.answer === 'Skipped' ? '—' : `${item.score}/10`}
                </span>
                <span style={{ color: 'var(--muted)', minWidth: 80 }}>{item.topic}</span>
                <span style={{ color: 'var(--text)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.question}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}