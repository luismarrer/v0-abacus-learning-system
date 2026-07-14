// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { useAudioSynth } from "./use-audio-synth"

vi.mock("@/components/sensory-provider", () => ({
  useSensorySettings: () => ({ soundEnabled: true }),
}))

class MockAudioParam {
  value = 0
  setValueAtTime = vi.fn()
  exponentialRampToValueAtTime = vi.fn()
  linearRampToValueAtTime = vi.fn()
}

class MockAudioNode {
  connect = vi.fn(() => this)
  disconnect = vi.fn()
}

class MockScheduledNode extends MockAudioNode {
  private endedListener: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn(() => this.endedListener?.())
  addEventListener = vi.fn((_event: string, listener: () => void) => {
    this.endedListener = listener
  })
}

class MockAudioContext {
  static instances: MockAudioContext[] = []

  currentTime = 0
  destination = new MockAudioNode()
  sampleRate = 44_100
  state = "interrupted"
  resume = vi.fn(async () => {
    this.state = "running"
  })

  constructor() {
    MockAudioContext.instances.push(this)
  }

  createDynamicsCompressor() {
    return Object.assign(new MockAudioNode(), {
      threshold: new MockAudioParam(),
      knee: new MockAudioParam(),
      ratio: new MockAudioParam(),
      attack: new MockAudioParam(),
      release: new MockAudioParam(),
    })
  }

  createGain() {
    return Object.assign(new MockAudioNode(), { gain: new MockAudioParam() })
  }

  createStereoPanner() {
    return Object.assign(new MockAudioNode(), { pan: new MockAudioParam() })
  }

  createOscillator() {
    return Object.assign(new MockScheduledNode(), {
      frequency: new MockAudioParam(),
      type: "sine",
    })
  }

  createBufferSource() {
    return Object.assign(new MockScheduledNode(), { buffer: null })
  }

  createBiquadFilter() {
    return Object.assign(new MockAudioNode(), {
      frequency: new MockAudioParam(),
      Q: new MockAudioParam(),
      type: "lowpass",
    })
  }

  createBuffer(_channels: number, length: number) {
    return {
      sampleRate: this.sampleRate,
      getChannelData: () => new Float32Array(length),
    }
  }
}

const audioContextDescriptor = Object.getOwnPropertyDescriptor(window, "AudioContext")
const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState")

beforeAll(() => {
  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    value: MockAudioContext,
  })
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  })
})

afterEach(() => {
  cleanup()
  MockAudioContext.instances.length = 0
})

afterAll(() => {
  if (audioContextDescriptor) {
    Object.defineProperty(window, "AudioContext", audioContextDescriptor)
  } else {
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      value: undefined,
    })
  }
  if (visibilityDescriptor) {
    Object.defineProperty(document, "visibilityState", visibilityDescriptor)
  }
})

function Harness() {
  const { playBeadClack } = useAudioSynth()
  return <button type="button" onClick={() => playBeadClack()}>Play clack</button>
}

describe("useAudioSynth", () => {
  it("resumes an interrupted context initially and after returning to the foreground", async () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: /play clack/i }))
    await act(async () => undefined)

    const context = MockAudioContext.instances[0]
    expect(context.resume).toHaveBeenCalledTimes(1)

    context.state = "interrupted"
    document.dispatchEvent(new Event("visibilitychange"))
    await act(async () => undefined)

    expect(context.resume).toHaveBeenCalledTimes(2)
    expect(context.state).toBe("running")
  })
})
