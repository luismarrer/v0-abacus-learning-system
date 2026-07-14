"use client"

import { useCallback, useEffect } from "react"
import { useSensorySettings } from "@/components/sensory-provider"

interface AudioGraph {
  context: AudioContext
  output: AudioNode
}

interface SpatialOutput {
  node: AudioNode
  disconnect: () => void
}

let sharedContext: AudioContext | null = null
let sharedOutput: AudioNode | null = null
let sharedNoiseBuffer: AudioBuffer | null = null

function forgetAudioGraph(context: AudioContext) {
  if (sharedContext !== context) return
  try {
    sharedOutput?.disconnect()
  } catch {
    // The output may already be disconnected by the browser.
  }
  sharedContext = null
  sharedOutput = null
  sharedNoiseBuffer = null
  if (context.state !== "closed") {
    void context.close().catch(() => undefined)
  }
}

function resumeAudioContext(context: AudioContext) {
  if (context.state === "running") return
  void context.resume()
    .then(() => {
      if (context.state !== "running") forgetAudioGraph(context)
    })
    .catch(() => forgetAudioGraph(context))
}

function createAudioGraph(): AudioGraph | null {
  if (typeof window === "undefined") return null

  if (!sharedContext || sharedContext.state === "closed" || !sharedOutput) {
    const AudioContextClass = window.AudioContext || (window as typeof window & {
      webkitAudioContext?: typeof AudioContext
    }).webkitAudioContext
    if (!AudioContextClass) return null

    try {
      sharedContext = new AudioContextClass()
      const compressor = sharedContext.createDynamicsCompressor()
      compressor.threshold.value = -18
      compressor.knee.value = 16
      compressor.ratio.value = 5
      compressor.attack.value = 0.003
      compressor.release.value = 0.12

      const master = sharedContext.createGain()
      master.gain.value = 0.72
      compressor.connect(master)
      master.connect(sharedContext.destination)
      sharedOutput = compressor
      sharedNoiseBuffer = null
    } catch {
      sharedContext = null
      sharedOutput = null
      return null
    }
  }

  resumeAudioContext(sharedContext)

  return { context: sharedContext, output: sharedOutput }
}

function getNoiseBuffer(context: AudioContext) {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === context.sampleRate) {
    return sharedNoiseBuffer
  }

  const bufferSize = Math.floor(context.sampleRate * 0.02)
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < bufferSize; index += 1) {
    data[index] = (Math.random() * 2) - 1
  }
  sharedNoiseBuffer = buffer
  return buffer
}

function createSpatialOutput(
  context: AudioContext,
  output: AudioNode,
  pan: number,
): SpatialOutput {
  if (typeof context.createStereoPanner !== "function") {
    return { node: output, disconnect: () => undefined }
  }
  const panner = context.createStereoPanner()
  panner.pan.value = Math.max(-1, Math.min(1, pan))
  panner.connect(output)
  return {
    node: panner,
    disconnect: () => panner.disconnect(),
  }
}

export function useAudioSynth() {
  const { soundEnabled } = useSensorySettings()

  const getGraph = useCallback(() => soundEnabled ? createAudioGraph() : null, [soundEnabled])

  useEffect(() => {
    const resumeWhenVisible = () => {
      if (document.visibilityState === "visible" && soundEnabled && sharedContext) {
        resumeAudioContext(sharedContext)
      }
    }
    document.addEventListener("visibilitychange", resumeWhenVisible)
    return () => document.removeEventListener("visibilitychange", resumeWhenVisible)
  }, [soundEnabled])

  const playBeadClack = useCallback((
    type: "heaven" | "earth" | "soft" = "earth",
    pan = 0,
  ) => {
    const graph = getGraph()
    if (!graph) return

    const { context, output } = graph
    const now = context.currentTime
    const spatialOutput = createSpatialOutput(context, output, pan)

    const oscillator = context.createOscillator()
    const oscillatorGain = context.createGain()
    oscillator.connect(oscillatorGain)
    oscillatorGain.connect(spatialOutput.node)

    const noise = context.createBufferSource()
    noise.buffer = getNoiseBuffer(context)
    const noiseFilter = context.createBiquadFilter()
    noiseFilter.type = "bandpass"
    const noiseGain = context.createGain()
    noise.connect(noiseFilter)
    noiseFilter.connect(noiseGain)
    noiseGain.connect(spatialOutput.node)

    if (type === "heaven") {
      oscillator.frequency.setValueAtTime(1_300, now)
      oscillator.type = "triangle"
      oscillatorGain.gain.setValueAtTime(0.11, now)
      oscillatorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028)
      noiseFilter.frequency.setValueAtTime(2_100, now)
      noiseFilter.Q.value = 5
      noiseGain.gain.setValueAtTime(0.12, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016)
    } else if (type === "earth") {
      oscillator.frequency.setValueAtTime(860, now)
      oscillator.type = "triangle"
      oscillatorGain.gain.setValueAtTime(0.13, now)
      oscillatorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038)
      noiseFilter.frequency.setValueAtTime(1_500, now)
      noiseFilter.Q.value = 4
      noiseGain.gain.setValueAtTime(0.15, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022)
    } else {
      oscillator.frequency.setValueAtTime(1_050, now)
      oscillator.type = "sine"
      oscillatorGain.gain.setValueAtTime(0.07, now)
      oscillatorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022)
      noiseFilter.frequency.setValueAtTime(1_750, now)
      noiseFilter.Q.value = 3
      noiseGain.gain.setValueAtTime(0.05, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012)
    }

    oscillator.start(now)
    oscillator.stop(now + 0.045)
    noise.start(now)
    noise.stop(now + 0.045)
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect()
      oscillatorGain.disconnect()
      noise.disconnect()
      noiseFilter.disconnect()
      noiseGain.disconnect()
      spatialOutput.disconnect()
    }, { once: true })
  }, [getGraph])

  const playSuccessSound = useCallback(() => {
    const graph = getGraph()
    if (!graph) return
    const { context, output } = graph
    const now = context.currentTime
    const notes = [523.25, 659.25, 783.99]

    notes.forEach((frequency, index) => {
      const time = now + (index * 0.075)
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.connect(gain)
      gain.connect(output)
      oscillator.type = "sine"
      oscillator.frequency.setValueAtTime(frequency, time)
      gain.gain.setValueAtTime(0.001, time)
      gain.gain.linearRampToValueAtTime(0.1, time + 0.018)
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2)
      oscillator.start(time)
      oscillator.stop(time + 0.22)
      oscillator.addEventListener("ended", () => {
        oscillator.disconnect()
        gain.disconnect()
      }, { once: true })
    })
  }, [getGraph])

  const playErrorSound = useCallback(() => {
    const graph = getGraph()
    if (!graph) return
    const { context, output } = graph
    const now = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.connect(gain)
    gain.connect(output)
    oscillator.type = "triangle"
    oscillator.frequency.setValueAtTime(120, now)
    oscillator.frequency.exponentialRampToValueAtTime(82, now + 0.13)
    gain.gain.setValueAtTime(0.09, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
    oscillator.start(now)
    oscillator.stop(now + 0.15)
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect()
      gain.disconnect()
    }, { once: true })
  }, [getGraph])

  return { playBeadClack, playSuccessSound, playErrorSound }
}
