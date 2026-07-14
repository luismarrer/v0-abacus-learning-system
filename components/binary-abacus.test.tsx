// @vitest-environment jsdom

import { useState } from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { BinaryAbacus, type BinaryState } from "./binary-abacus"

class MockPointerEvent extends MouseEvent {
  readonly pointerId: number
  readonly pointerType: string

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
    this.pointerType = init.pointerType ?? "touch"
  }
}

const originalPointerEvent = window.PointerEvent

beforeAll(() => {
  window.PointerEvent = MockPointerEvent as unknown as typeof PointerEvent
})

afterEach(cleanup)

afterAll(() => {
  window.PointerEvent = originalPointerEvent
})

function Harness({
  disabled = false,
  interactionEpoch = 0,
  onFocus,
}: {
  disabled?: boolean
  interactionEpoch?: number
  onFocus?: (index: number) => void
}) {
  const [bits, setBits] = useState<BinaryState>(Array(8).fill(false))

  return (
    <BinaryAbacus
      bits={bits}
      interactionDisabled={disabled}
      interactionEpoch={interactionEpoch}
      onFocusedBitChange={onFocus}
      onBitToggle={(bitIndex) => setBits((previous) => previous.map((bit, index) => (
        index === bitIndex ? !bit : bit
      )))}
    />
  )
}

describe("BinaryAbacus", () => {
  it("keeps all eight physical tracks in one instrument and toggles a bit", () => {
    render(<Harness />)

    expect(screen.getAllByRole("group", { name: /bit 2 to the power/i })).toHaveLength(8)
    expect(screen.getAllByRole("button").filter((button) => button.tabIndex === 0)).toHaveLength(1)
    const onesBit = screen.getByRole("button", { name: /bit worth 1, currently 0/i })
    fireEvent.pointerDown(onesBit, {
      button: 0,
      pointerId: 11,
      pointerType: "touch",
    })
    fireEvent.pointerUp(onesBit, {
      button: 0,
      pointerId: 11,
      pointerType: "touch",
    })
    fireEvent.click(onesBit, { detail: 1 })

    expect(screen.getByRole("button", { name: /bit worth 1, currently 1/i })
      .getAttribute("aria-pressed")).toBe("true")
  })

  it("reports focus using the bit index", () => {
    const onFocus = vi.fn()
    render(<Harness onFocus={onFocus} />)

    fireEvent.focus(screen.getByRole("button", { name: /bit worth 8/i }))

    expect(onFocus).toHaveBeenLastCalledWith(4)
  })

  it("locks every track when interaction is disabled", () => {
    render(<Harness disabled />)

    expect(screen.getAllByRole("button").every((button) => button.hasAttribute("disabled"))).toBe(true)
  })

  it("rejects a pointer click that began before an interaction epoch change", () => {
    const { rerender } = render(<Harness interactionEpoch={0} />)
    const onesBit = screen.getByRole("button", { name: /bit worth 1, currently 0/i })

    fireEvent.pointerDown(onesBit, {
      button: 0,
      pointerId: 12,
      pointerType: "touch",
    })
    rerender(<Harness interactionEpoch={1} />)
    fireEvent.pointerUp(onesBit, {
      button: 0,
      pointerId: 12,
      pointerType: "touch",
    })
    fireEvent.click(onesBit, { detail: 1 })

    expect(onesBit.getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(onesBit, { detail: 0 })
    expect(onesBit.getAttribute("aria-pressed")).toBe("true")
  })

  it("describes every keyboard command from the instrument region", () => {
    render(<Harness />)

    const instrument = screen.getByRole("region", {
      name: "Interactive eight-bit binary abacus",
    })
    const helpId = instrument.getAttribute("aria-describedby")
    const help = helpId ? document.getElementById(helpId) : null

    expect(help?.classList.contains("sr-only")).toBe(true)
    expect(help?.textContent).toMatch(/Left and Right choose a bit/i)
    expect(help?.textContent).toMatch(/Up or Down toggles it/i)
    expect(help?.textContent).toMatch(/0 to clear it or 1 to set it/i)
  })

  it("keeps the focused low bit visible when the mobile frame scrolls", async () => {
    const bits = Array(8).fill(false) as BinaryState
    const onBitToggle = vi.fn()
    const { rerender } = render(
      <BinaryAbacus bits={bits} focusedBitIndex={0} onBitToggle={onBitToggle} />,
    )
    const frame = screen.getByTestId("binary-frame")
    const lowBit = screen.getByRole("group", { name: /power 0/i })
    Object.defineProperties(frame, {
      clientWidth: { configurable: true, value: 340 },
      scrollWidth: { configurable: true, value: 352 },
    })
    Object.defineProperties(lowBit, {
      clientWidth: { configurable: true, value: 44 },
      offsetLeft: { configurable: true, value: 308 },
    })

    rerender(<BinaryAbacus bits={bits} focusedBitIndex={7} onBitToggle={onBitToggle} />)
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })

    expect(frame.scrollLeft).toBe(12)
  })
})
