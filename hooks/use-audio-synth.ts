"use client"

import { useRef, useCallback } from "react"

export function useAudioSynth() {
  const audioCtxRef = useRef<AudioContext | null>(null)

  const getAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume()
    }
    return audioCtxRef.current
  }, [])

  const playBeadClack = useCallback((type: "heaven" | "earth" | "soft" = "earth") => {
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime

    // 1. Transient/Body Oscillator
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.connect(oscGain)
    oscGain.connect(ctx.destination)

    // 2. White Noise Transient for Collision Snap
    const bufferSize = ctx.sampleRate * 0.02 // 20ms buffer
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1
    }
    
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    
    const noiseFilter = ctx.createBiquadFilter()
    noiseFilter.type = "bandpass"
    
    const noiseGain = ctx.createGain()
    noise.connect(noiseFilter)
    noiseFilter.connect(noiseGain)
    noiseGain.connect(ctx.destination)

    if (type === "heaven") {
      // Heaven bead: Higher pitch click
      osc.frequency.setValueAtTime(1400, now)
      osc.type = "triangle"
      oscGain.gain.setValueAtTime(0.12, now)
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025)

      noiseFilter.frequency.setValueAtTime(2200, now)
      noiseFilter.Q.value = 5
      noiseGain.gain.setValueAtTime(0.14, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.015)
    } else if (type === "earth") {
      // Earth bead: Medium-low pitch click
      osc.frequency.setValueAtTime(950, now)
      osc.type = "triangle"
      oscGain.gain.setValueAtTime(0.15, now)
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035)

      noiseFilter.frequency.setValueAtTime(1600, now)
      noiseFilter.Q.value = 4
      noiseGain.gain.setValueAtTime(0.18, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02)
    } else {
      // Soft click (Binary bits / switch toggle)
      osc.frequency.setValueAtTime(1100, now)
      osc.type = "sine"
      oscGain.gain.setValueAtTime(0.08, now)
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02)

      noiseFilter.frequency.setValueAtTime(1800, now)
      noiseFilter.Q.value = 3
      noiseGain.gain.setValueAtTime(0.06, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.01)
    }

    osc.start(now)
    osc.stop(now + 0.04)
    noise.start(now)
    noise.stop(now + 0.04)
  }, [getAudioContext])

  const playSuccessSound = useCallback(() => {
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.50] // C5, E5, G5, C6
    
    notes.forEach((freq, idx) => {
      const time = now + idx * 0.08 // arpeggio spacing

      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.type = "sine"
      osc.frequency.setValueAtTime(freq, time)

      // Linear fade-in, exponential decay
      gain.gain.setValueAtTime(0, time)
      gain.gain.linearRampToValueAtTime(0.12, time + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22)

      osc.start(time)
      osc.stop(time + 0.25)
    })
  }, [getAudioContext])

  const playErrorSound = useCallback(() => {
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime

    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(ctx.destination)

    osc1.type = "sawtooth"
    osc2.type = "sawtooth"

    // Buzzy detuned oscillators sliding down
    osc1.frequency.setValueAtTime(95, now)
    osc1.frequency.linearRampToValueAtTime(75, now + 0.15)
    
    osc2.frequency.setValueAtTime(98, now)
    osc2.frequency.linearRampToValueAtTime(78, now + 0.15)

    gain.gain.setValueAtTime(0.1, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15)

    osc1.start(now)
    osc1.stop(now + 0.18)
    osc2.start(now)
    osc2.stop(now + 0.18)
  }, [getAudioContext])

  return {
    playBeadClack,
    playSuccessSound,
    playErrorSound,
  }
}
