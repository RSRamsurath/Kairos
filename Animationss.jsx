/**
 * AnimationPlayer
 * ───────────────────────────────────────────────────────────────
 * SWAP YOUR ANIMATION FILES HERE:
 *
 *   src/assets/animations/speaking.mp4   ← plays when AI is speaking
 *   src/assets/animations/listening.mp4  ← plays when mic is recording
 *   src/assets/animations/idle.mp4       ← plays when waiting
 *
 * Just replace the files — file names must stay the same,
 * or update the imports below to match your filenames.
 * ───────────────────────────────────────────────────────────────
 */

import { useRef, useEffect } from 'react'

// ── ANIMATION FILE IMPORTS ──────────────────────────────────────
// Replace the files at these paths with your own animations.
// Supported formats: .mp4, .webm, .mov
import speakingAnim from '../animations/speaking.mp4'
import listeningAnim from '../animations/listening.mp4'
import idleAnim from '../animations/idle.mp4'
// ────────────────────────────────────────────────────────────────

const ANIM_MAP = {
  speaking:  speakingAnim,
  listening: listeningAnim,
  idle:      idleAnim,
}

export default function AnimationPlayer({ status }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const src = ANIM_MAP[status] || ANIM_MAP.idle
    if (video.src !== src) {
      video.src = src
      video.load()
    }
    video.play().catch(() => {})
  }, [status])

  return (
    <div style={{
      width: '100%',
      maxWidth: 360,
      aspectRatio: '1/1',
      borderRadius: '50%',
      overflow: 'hidden',
      position: 'relative',
      border: `2px solid ${
        status === 'speaking'  ? 'var(--gold)' :
        status === 'listening' ? 'var(--success)' :
        'var(--border2)'
      }`,
      boxShadow: status === 'speaking'
        ? '0 0 40px rgba(201,168,76,0.25)'
        : status === 'listening'
        ? '0 0 40px rgba(34,197,94,0.2)'
        : 'none',
      transition: 'border-color 0.4s, box-shadow 0.4s',
    }}>
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        playsInline
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />

      {/* Status ring overlay */}
      {status !== 'idle' && (
        <div style={{
          position: 'absolute', inset: -8,
          borderRadius: '50%',
          border: `2px solid ${status === 'speaking' ? 'var(--gold)' : 'var(--success)'}`,
          opacity: 0.4,
          animation: 'pulse-ring 2s ease-in-out infinite',
          pointerEvents: 'none',
        }} />
      )}

      {/* Status badge */}
      <div style={{
        position: 'absolute', bottom: 16, left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(9,9,11,0.85)',
        backdropFilter: 'blur(8px)',
        border: `1px solid var(--border2)`,
        borderRadius: 20, padding: '4px 14px',
        fontSize: 11, fontFamily: 'var(--font-mono)',
        color: status === 'speaking'  ? 'var(--gold)' :
               status === 'listening' ? 'var(--success)' :
               'var(--muted)',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
      }}>
        {status === 'speaking'  ? '● speaking'  :
         status === 'listening' ? '● listening' : '○ idle'}
      </div>
    </div>
  )
}