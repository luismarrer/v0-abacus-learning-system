// @vitest-environment jsdom

import { useRef, useState } from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TrainingMode } from "./training-mode"

const originalVisibilityState = Object.getOwnPropertyDescriptor(document, "visibilityState")

vi.mock("@/hooks/use-audio-synth", () => ({
  useAudioSynth: () => ({
    playErrorSound: vi.fn(),
    playSuccessSound: vi.fn(),
  }),
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  if (originalVisibilityState) {
    Object.defineProperty(document, "visibilityState", originalVisibilityState)
  }
})

function Harness({
  onInteractionLockChange,
  onNewChallenge,
  onRequestInstrumentFocus,
}: {
  onInteractionLockChange?: (locked: boolean) => void
  onNewChallenge: () => void
  onRequestInstrumentFocus?: () => void
}) {
  const [currentNumber, setCurrentNumber] = useState(0)
  const targetRef = useRef(0)

  return (
    <>
      <TrainingMode
        currentNumber={currentNumber}
        isBinaryMode={false}
        maxNumber={9999}
        sorobanMoves={[]}
        onInteractionLockChange={onInteractionLockChange}
        onNewChallenge={(target, startingNumber) => {
          targetRef.current = target
          setCurrentNumber(startingNumber ?? 0)
          onNewChallenge()
        }}
        onRequestInstrumentFocus={onRequestInstrumentFocus}
        onReset={() => setCurrentNumber(0)}
      />
      <button type="button" onClick={() => setCurrentNumber(targetRef.current)}>
        Solve current challenge
      </button>
      <button type="button" data-abacus-keyboard-surface>
        Instrument surface
      </button>
      <output aria-label="Harness value">{currentNumber}</output>
    </>
  )
}

describe("TrainingMode lifecycle", () => {
  it("announces and focuses the first challenge", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0)
    render(<Harness onNewChallenge={vi.fn()} />)

    fireEvent.click(screen.getByRole("button", { name: /start practice/i }))
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })

    const challenge = screen.getByRole("heading", {
      name: /new challenge: represent 1/i,
    })
    expect(document.activeElement).toBe(challenge)
    expect(challenge.closest("[role='status']")?.getAttribute("aria-live")).toBe("polite")
    expect(challenge.closest("[role='status']")?.getAttribute("aria-atomic")).toBe("true")
  })

  it("offers combined complements as a focused practice technique", () => {
    render(<Harness onNewChallenge={vi.fn()} />)

    fireEvent.click(screen.getByRole("button", { name: /addition/i }))

    expect(screen.getByRole("option", { name: "Combined complements" })).toBeTruthy()
  })

  it("cancels the pending next challenge when a session ends", () => {
    vi.useFakeTimers()
    vi.spyOn(Math, "random").mockReturnValue(0)
    const onNewChallenge = vi.fn()
    render(<Harness onNewChallenge={onNewChallenge} />)

    fireEvent.click(screen.getByRole("button", { name: /start practice/i }))
    fireEvent.click(screen.getByRole("button", { name: /solve current challenge/i }))
    expect(screen.getByText(/correct · next challenge/i)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /^end$/i }))
    act(() => vi.advanceTimersByTime(1000))

    expect(onNewChallenge).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("status", { name: /harness value/i }).textContent).toBe("0")
  })

  it("restarts the same challenge with Retry instead of generating another target", () => {
    vi.spyOn(Math, "random").mockReturnValue(0)
    const onNewChallenge = vi.fn()
    render(<Harness onNewChallenge={onNewChallenge} />)

    fireEvent.click(screen.getByRole("button", { name: /start practice/i }))
    expect(screen.getByRole("heading", { name: /represent 1/i })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: /^check$/i }))
    expect(screen.getByText(/keep going/i)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /^retry$/i }))

    expect(onNewChallenge).toHaveBeenCalledTimes(2)
    expect(screen.getByRole("heading", { name: /represent 1/i })).toBeTruthy()
    expect(screen.queryByText(/keep going/i)).toBeNull()
  })

  it("supports R as the instrument-scoped retry shortcut", () => {
    vi.spyOn(Math, "random").mockReturnValue(0)
    const onNewChallenge = vi.fn()
    render(<Harness onNewChallenge={onNewChallenge} />)

    fireEvent.click(screen.getByRole("button", { name: /start practice/i }))
    fireEvent.keyDown(screen.getByRole("button", { name: /instrument surface/i }), { key: "r" })

    expect(onNewChallenge).toHaveBeenCalledTimes(2)
    expect(screen.getByRole("heading", { name: /represent 1/i })).toBeTruthy()
  })

  it("restores instrument focus after an automatically advanced challenge", () => {
    vi.useFakeTimers()
    vi.spyOn(Math, "random").mockReturnValue(0)
    const onRequestInstrumentFocus = vi.fn()
    render(
      <Harness
        onNewChallenge={vi.fn()}
        onRequestInstrumentFocus={onRequestInstrumentFocus}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: /start practice/i }))
    fireEvent.click(screen.getByRole("button", { name: /solve current challenge/i }))
    act(() => vi.advanceTimersByTime(1000))

    expect(onRequestInstrumentFocus).toHaveBeenCalledOnce()
  })

  it("pauses automatically when a tablet app moves to the background", () => {
    render(<Harness onNewChallenge={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: /start practice/i }))

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    })
    act(() => document.dispatchEvent(new Event("visibilitychange")))

    expect(screen.getByRole("button", { name: /^resume$/i })).toBeTruthy()
    expect(screen.getByText(/paused · the abacus is locked/i)).toBeTruthy()
  })

  it("reports each pause lock transition once", () => {
    const onInteractionLockChange = vi.fn()
    render(
      <Harness
        onInteractionLockChange={onInteractionLockChange}
        onNewChallenge={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /start practice/i }))

    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }))
    expect(onInteractionLockChange.mock.calls).toEqual([[true]])

    fireEvent.click(screen.getByRole("button", { name: /^resume$/i }))
    expect(onInteractionLockChange.mock.calls).toEqual([[true], [false]])
  })
})
