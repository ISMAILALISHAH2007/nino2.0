'use client'

import { useEffect, useRef } from 'react'

interface VoiceVisualizerProps {
  voiceState: 'idle' | 'listening' | 'speaking'
}

export function VoiceVisualizer({ voiceState }: VoiceVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const volumeRef = useRef<number>(0)

  // Web Audio microphone listener setup
  useEffect(() => {
    if (voiceState !== 'listening') {
      cleanupAudio()
      return
    }

    let active = true

    async function initAudio() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (!active) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream

        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
        const audioCtx = new AudioContextClass()
        const analyser = audioCtx.createAnalyser()
        analyser.fftSize = 256

        const source = audioCtx.createMediaStreamSource(stream)
        source.connect(analyser)

        audioContextRef.current = audioCtx
        analyserRef.current = analyser
      } catch (err) {
        console.warn('Microphone access declined or unavailable for visualizer:', err)
      }
    }

    initAudio()

    return () => {
      active = false
      cleanupAudio()
    }
  }, [voiceState])

  function cleanupAudio() {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      if (audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {})
      }
      audioContextRef.current = null
    }
    analyserRef.current = null
    volumeRef.current = 0
  }

  // Animation Loop setup
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Resize canvas helper
    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * (window.devicePixelRatio || 1)
      canvas.height = rect.height * (window.devicePixelRatio || 1)
      ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1)
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    let phase = 0

    // Fluid waves configurations
    const waves = [
      { color: 'rgba(139, 92, 246, 0.35)', speed: 0.08, frequency: 0.015, phaseShift: 0.2 }, // Violet
      { color: 'rgba(99, 102, 241, 0.25)', speed: 0.05, frequency: 0.01, phaseShift: 1.5 },  // Indigo
      { color: 'rgba(6, 182, 212, 0.2)', speed: 0.07, frequency: 0.02, phaseShift: 3.1 },   // Cyan
      { color: 'rgba(236, 72, 153, 0.15)', speed: 0.04, frequency: 0.008, phaseShift: 4.8 }  // Pink
    ]

    const render = () => {
      const width = canvas.width / (window.devicePixelRatio || 1)
      const height = canvas.height / (window.devicePixelRatio || 1)
      const midY = height / 2

      ctx.clearRect(0, 0, width, height)

      // Fetch volume levels from microphone analyser node
      if (voiceState === 'listening' && analyserRef.current) {
        const bufferLength = analyserRef.current.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)
        analyserRef.current.getByteFrequencyData(dataArray)

        let sum = 0
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i]
        }
        const average = sum / bufferLength
        // Smoothened scaling interpolation
        volumeRef.current = volumeRef.current * 0.75 + (average / 128) * 0.25
      } else if (voiceState === 'speaking') {
        // Generate simulated speech ripples using time-based equations
        const pulse = Math.sin(Date.now() * 0.005) * 0.4 + 0.6
        const speakAmplitude = Math.max(0.15, Math.abs(Math.sin(Date.now() * 0.001)) * pulse)
        volumeRef.current = volumeRef.current * 0.85 + speakAmplitude * 0.15
      } else {
        // Idle gentle breathing volume level
        volumeRef.current = volumeRef.current * 0.9 + 0.06 * 0.1
      }

      phase += 0.03

      ctx.save()
      ctx.globalCompositeOperation = 'screen'

      // Layered sine wave visualizer renderer
      waves.forEach((wave) => {
        ctx.beginPath()
        
        ctx.shadowBlur = 18
        ctx.shadowColor = wave.color
        ctx.strokeStyle = wave.color
        ctx.lineWidth = 2.5

        for (let x = 0; x < width; x++) {
          // Attenuation calculation to taper waves towards the edges
          const edgeAttenuation = Math.sin((x / width) * Math.PI)
          
          // Wave height calculation
          const maxAmp = midY - 6
          const currentAmp = maxAmp * volumeRef.current * edgeAttenuation
          
          const y = midY + Math.sin(x * wave.frequency + phase * wave.speed + wave.phaseShift) * currentAmp
          
          if (x === 0) {
            ctx.moveTo(x, y)
          } else {
            ctx.lineTo(x, y)
          }
        }
        ctx.stroke()
      })

      ctx.restore()
      animationFrameRef.current = requestAnimationFrame(render)
    }

    render()

    return () => {
      window.removeEventListener('resize', resizeCanvas)
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [voiceState])

  return (
    <div className="w-full flex items-center justify-center h-20 relative select-none">
      {/* Background soft glow panel behind canvas */}
      <div className="absolute inset-x-8 inset-y-2 rounded-full bg-violet-600/5 dark:bg-violet-500/5 blur-xl pointer-events-none" />
      <canvas ref={canvasRef} className="w-full h-full block z-10" />
    </div>
  )
}
