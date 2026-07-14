// @vitest-environment jsdom

import { useState } from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { applySorobanMove, type SorobanMove } from "@/lib/soroban-operations"
import { Abacus, type SorobanState } from "./abacus"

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
const originalSetPointerCapture = HTMLElement.prototype.setPointerCapture

beforeAll(() => {
  window.PointerEvent = MockPointerEvent as unknown as typeof PointerEvent
  HTMLElement.prototype.setPointerCapture = vi.fn()
})

afterEach(cleanup)

afterAll(() => {
  window.PointerEvent = originalPointerEvent
  HTMLElement.prototype.setPointerCapture = originalSetPointerCapture
})

function emptyState(): SorobanState[] {
  return Array.from({ length: 9 }, () => ({ heaven: false, earth: 0 }))
}

function Harness({
  initial = emptyState(),
  onMove,
  onFocus,
  onActionStateChange,
  disabled = false,
  interactionEpoch = 0,
}: {
  initial?: SorobanState[]
  onMove?: (move: SorobanMove) => void
  onFocus?: (index: number) => void
  onActionStateChange?: (actionId: number, active: boolean) => void
  disabled?: boolean
  interactionEpoch?: number
}) {
  const [states, setStates] = useState(initial)

  return (
    <Abacus
      columnStates={states}
      interactionDisabled={disabled}
      interactionEpoch={interactionEpoch}
      onActionStateChange={onActionStateChange}
      onFocusedColumnChange={onFocus}
      onColumnChange={(columnIndex, state, move) => {
        setStates((previous) => move
          ? applySorobanMove(previous, move)
          : previous.map((column, index) => index === columnIndex ? state : column))
        if (move) onMove?.(move)
      }}
    />
  )
}

function pointer(
  button: HTMLElement,
  type: "down" | "move" | "up",
  pointerId: number,
  clientY: number,
  pointerType: "mouse" | "touch" = "touch",
) {
  const eventName = type === "down" ? "pointerDown" : type === "move" ? "pointerMove" : "pointerUp"
  fireEvent[eventName](button, { button: 0, pointerId, pointerType, clientY })
}

describe("Abacus touch interaction", () => {
  it("renders nine rods and toggles an earth bead by tap", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)

    expect(screen.getAllByRole("group", { name: /column, digit/i })).toHaveLength(9)
    expect(screen.getAllByRole("button").filter((button) => button.tabIndex === 0)).toHaveLength(1)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 1, 100)
    pointer(bead, "up", 1, 103)
    fireEvent.click(bead, { detail: 1 })

    expect(bead.getAttribute("aria-pressed")).toBe("true")
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove.mock.calls[0][0]).toMatchObject({
      columnIndex: 8,
      deck: "earth",
      direction: "toward",
      beadCount: 1,
    })
  })

  it("follows an upward drag, commits on release, and suppresses the synthetic click", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 4, 100)
    pointer(bead, "move", 4, 55)

    expect(bead.getAttribute("data-dragging")).toBe("true")
    expect(bead.style.getPropertyValue("--soroban-drag-y")).toBe("-45px")

    pointer(bead, "up", 4, 55)
    fireEvent.click(bead, { detail: 1 })

    expect(bead.getAttribute("aria-pressed")).toBe("true")
    expect(bead.getAttribute("data-dragging")).toBe("false")
    expect(onMove).toHaveBeenCalledTimes(1)
  })

  it("does not reinterpret a returned drag as a tap", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 40, 100)
    pointer(bead, "move", 40, 55)
    pointer(bead, "move", 40, 100)
    pointer(bead, "up", 40, 100)
    fireEvent.click(bead, { detail: 1 })

    expect(bead.getAttribute("aria-pressed")).toBe("false")
    expect(bead.getAttribute("data-dragging")).toBe("false")
    expect(onMove).not.toHaveBeenCalled()
  })

  it("moves every connected earth bead during a grouped drag preview", () => {
    render(<Harness />)
    const earthBeads = [1, 2, 3, 4].map((number) => screen.getByRole("button", {
      name: new RegExp(`ones earth bead ${number} of 4`, "i"),
    }))

    pointer(earthBeads[3], "down", 12, 120)
    pointer(earthBeads[3], "move", 12, 75)

    for (const bead of earthBeads) {
      expect(bead.getAttribute("data-moving")).toBe("true")
      expect(bead.style.getPropertyValue("--soroban-drag-y")).toBe("-45px")
    }

    pointer(earthBeads[3], "up", 12, 75)
    fireEvent.click(earthBeads[3], { detail: 1 })

    expect(screen.getByRole("group", { name: /ones column, digit 4/i })).toBeTruthy()
  })

  it("preserves one connected preview when another earth pointer ends", () => {
    render(<Harness />)
    const earthBeads = [1, 2, 3, 4].map((number) => screen.getByRole("button", {
      name: new RegExp(`ones earth bead ${number} of 4`, "i"),
    }))

    pointer(earthBeads[3], "down", 50, 120)
    pointer(earthBeads[3], "move", 50, 75)
    pointer(earthBeads[1], "down", 51, 110)
    pointer(earthBeads[1], "move", 51, 80)

    expect(earthBeads[0].style.getPropertyValue("--soroban-drag-y")).toBe("-30px")
    expect(earthBeads[3].style.getPropertyValue("--soroban-drag-y")).toBe("-45px")

    pointer(earthBeads[1], "up", 51, 80)

    for (const bead of earthBeads.slice(2)) {
      expect(bead.getAttribute("data-moving")).toBe("true")
      expect(bead.style.getPropertyValue("--soroban-drag-y")).toBe("-45px")
    }

    fireEvent.pointerCancel(earthBeads[3], { pointerId: 50, pointerType: "touch" })
  })

  it("moves an active earth bead away with a downward drag", () => {
    const initial = emptyState()
    initial[8] = { heaven: false, earth: 1 }
    const onMove = vi.fn()
    render(<Harness initial={initial} onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 2, 50)
    pointer(bead, "move", 2, 90)
    pointer(bead, "up", 2, 90)
    fireEvent.click(bead, { detail: 1 })

    expect(bead.getAttribute("aria-pressed")).toBe("false")
    expect(onMove.mock.calls[0][0]).toMatchObject({
      direction: "away",
      beadCount: 1,
    })
  })

  it("supports an authentic two-finger pinch to place six", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })
    const earth = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(heaven, "down", 10, 40)
    pointer(earth, "down", 11, 110)
    pointer(heaven, "move", 10, 80)
    pointer(earth, "move", 11, 70)
    pointer(heaven, "up", 10, 80)
    pointer(earth, "up", 11, 70)
    fireEvent.click(heaven, { detail: 1 })
    fireEvent.click(earth, { detail: 1 })

    expect(screen.getByRole("group", { name: /ones column, digit 6/i })).toBeTruthy()
    expect(onMove).toHaveBeenCalledTimes(2)
    const moves = onMove.mock.calls.map(([move]) => move as SorobanMove)
    expect(moves).toEqual(expect.arrayContaining([
      expect.objectContaining({ deck: "heaven", direction: "toward", beadCount: 1 }),
      expect.objectContaining({ deck: "earth", direction: "toward", beadCount: 1 }),
    ]))
    expect(moves[0].actionId).toBeTypeOf("number")
    expect(moves[1].actionId).toBe(moves[0].actionId)
  })

  it("keeps a shared action open until its final pinch pointer ends", () => {
    const onActionStateChange = vi.fn()
    render(<Harness onActionStateChange={onActionStateChange} />)
    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })
    const earth = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(heaven, "down", 90, 40)
    pointer(earth, "down", 91, 110)
    const actionId = onActionStateChange.mock.calls[0][0] as number
    expect(onActionStateChange.mock.calls).toEqual([[actionId, true]])

    pointer(heaven, "move", 90, 80)
    pointer(heaven, "up", 90, 80)
    expect(onActionStateChange.mock.calls).toEqual([[actionId, true]])

    pointer(earth, "move", 91, 70)
    pointer(earth, "up", 91, 70)
    expect(onActionStateChange.mock.calls).toEqual([
      [actionId, true],
      [actionId, false],
    ])
  })

  it("closes a one-finger action before its completed tap is reported", () => {
    const events: string[] = []
    render(<Harness
      onActionStateChange={(actionId, active) => {
        events.push(`${actionId}:${active ? "open" : "closed"}`)
      }}
      onMove={(move) => events.push(`${move.actionId}:move`)}
    />)
    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })

    pointer(heaven, "down", 92, 40)
    pointer(heaven, "up", 92, 42)

    const actionId = events[0].split(":")[0]
    expect(events).toEqual([
      `${actionId}:open`,
      `${actionId}:closed`,
      `${actionId}:move`,
    ])
  })

  it("combines a two-finger pinch with a grouped earth drag to place nine", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })
    const fourthEarth = screen.getByRole("button", { name: /ones earth bead 4 of 4/i })

    pointer(heaven, "down", 30, 40)
    pointer(fourthEarth, "down", 31, 120)
    pointer(heaven, "move", 30, 80)
    pointer(fourthEarth, "move", 31, 75)
    pointer(heaven, "up", 30, 80)
    pointer(fourthEarth, "up", 31, 75)
    fireEvent.click(heaven, { detail: 1 })
    fireEvent.click(fourthEarth, { detail: 1 })

    expect(screen.getByRole("group", { name: /ones column, digit 9/i })).toBeTruthy()
    const moves = onMove.mock.calls.map(([move]) => move as SorobanMove)
    expect(moves).toEqual([
      expect.objectContaining({ deck: "heaven", direction: "toward", beadCount: 1 }),
      expect.objectContaining({ deck: "earth", direction: "toward", beadCount: 4 }),
    ])
    expect(moves[0].actionId).toBeTypeOf("number")
    expect(moves[1].actionId).toBe(moves[0].actionId)
  })

  it("does not treat pointer actions linked only by a held third finger as a pinch", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const heldBead = screen.getByRole("button", { name: /tens heaven bead/i })
    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })
    const earth = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(heldBead, "down", 20, 40)
    pointer(heaven, "down", 21, 40)
    pointer(heaven, "move", 21, 80)
    pointer(heaven, "up", 21, 80)
    pointer(earth, "down", 22, 110)
    pointer(earth, "move", 22, 70)
    pointer(earth, "up", 22, 70)
    fireEvent.pointerCancel(heldBead, { pointerId: 20, pointerType: "touch" })

    const moves = onMove.mock.calls.map(([move]) => move as SorobanMove)
    expect(moves).toHaveLength(2)
    expect(moves[0].actionId).not.toBe(moves[1].actionId)
  })

  it("preserves distinct action ids for separate mouse taps", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 60, 100, "mouse")
    pointer(bead, "up", 60, 100, "mouse")
    fireEvent.click(bead, { detail: 1 })
    pointer(bead, "down", 61, 100, "mouse")
    pointer(bead, "up", 61, 100, "mouse")
    fireEvent.click(bead, { detail: 1 })

    const moves = onMove.mock.calls.map(([move]) => move as SorobanMove)
    expect(moves).toHaveLength(2)
    expect(moves[0].actionId).toBeTypeOf("number")
    expect(moves[1].actionId).toBeTypeOf("number")
    expect(moves[0].actionId).not.toBe(moves[1].actionId)
  })

  it("treats a short drag as neither a swipe nor a tap", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 3, 100)
    pointer(bead, "move", 3, 110)
    expect(bead.style.getPropertyValue("--soroban-drag-y")).toBe("0px")
    pointer(bead, "up", 3, 110)
    fireEvent.click(bead, { detail: 1 })

    expect(bead.getAttribute("aria-pressed")).toBe("false")
    expect(onMove).not.toHaveBeenCalled()
  })

  it("ignores a second pointer on the same bead without corrupting the first", () => {
    const onMove = vi.fn()
    render(<Harness onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 1, 100)
    pointer(bead, "down", 2, 100)
    pointer(bead, "move", 2, 50)
    pointer(bead, "up", 2, 50)
    fireEvent.click(bead, { detail: 1 })
    expect(onMove).not.toHaveBeenCalled()

    pointer(bead, "move", 1, 60)
    pointer(bead, "up", 1, 60)
    fireEvent.click(bead, { detail: 1 })

    expect(onMove).toHaveBeenCalledTimes(1)
    expect(bead.getAttribute("aria-pressed")).toBe("true")
  })

  it("cleans up a cancelled gesture and reports the focused rod", () => {
    const onMove = vi.fn()
    const onFocus = vi.fn()
    render(<Harness onMove={onMove} onFocus={onFocus} />)
    const bead = screen.getByRole("button", { name: /tens earth bead 1 of 4/i })

    bead.focus()
    expect(document.activeElement).toBe(bead)
    pointer(bead, "down", 7, 100)
    pointer(bead, "move", 7, 70)
    fireEvent.pointerCancel(bead, { pointerId: 7, pointerType: "touch" })
    fireEvent.click(bead, { detail: 1 })

    expect(onFocus).toHaveBeenLastCalledWith(7)
    expect(bead.getAttribute("data-dragging")).toBe("false")
    expect(onMove).not.toHaveBeenCalled()
  })

  it("cancels an active gesture without replacing the focused bead", () => {
    const onMove = vi.fn()
    const { rerender } = render(<Harness interactionEpoch={0} onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    bead.focus()
    expect(document.activeElement).toBe(bead)
    pointer(bead, "down", 70, 100)
    pointer(bead, "move", 70, 60)
    expect(bead.getAttribute("data-dragging")).toBe("true")

    rerender(<Harness interactionEpoch={1} onMove={onMove} />)

    expect(document.activeElement).toBe(bead)
    expect(bead.getAttribute("data-dragging")).toBe("false")
    pointer(bead, "up", 70, 60)
    fireEvent.click(bead, { detail: 1 })
    expect(onMove).not.toHaveBeenCalled()
  })

  it("allows keyboard activation immediately after an epoch cancels a pointer", () => {
    const onMove = vi.fn()
    const { rerender } = render(<Harness interactionEpoch={0} onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 71, 100)
    pointer(bead, "move", 71, 60)
    rerender(<Harness interactionEpoch={1} onMove={onMove} />)

    fireEvent.click(bead, { detail: 0 })

    expect(onMove).toHaveBeenCalledTimes(1)
    expect(bead.getAttribute("aria-pressed")).toBe("true")
  })

  it("accepts a fresh mouse click immediately after an epoch cancels a pointer", () => {
    const onMove = vi.fn()
    const { rerender } = render(<Harness interactionEpoch={0} onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    pointer(bead, "down", 72, 100, "mouse")
    pointer(bead, "move", 72, 60, "mouse")
    rerender(<Harness interactionEpoch={1} onMove={onMove} />)

    pointer(bead, "down", 73, 100, "mouse")
    fireEvent.click(bead, { detail: 1 })
    expect(onMove).not.toHaveBeenCalled()

    pointer(bead, "up", 73, 100, "mouse")
    fireEvent.click(bead, { detail: 1 })

    expect(onMove).toHaveBeenCalledTimes(1)
    expect(bead.getAttribute("aria-pressed")).toBe("true")
  })

  it("blocks interaction when the instrument is locked", () => {
    const onMove = vi.fn()
    render(<Harness disabled onMove={onMove} />)
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    fireEvent.click(bead)

    expect(bead).toHaveProperty("disabled", true)
    expect(onMove).not.toHaveBeenCalled()
  })

  it("scrolls the internal mobile frame to keep the focused units rod visible", async () => {
    const states = emptyState()
    const onColumnChange = vi.fn()
    const { rerender } = render(
      <Abacus
        columnStates={states}
        focusedColumnIndex={0}
        onColumnChange={onColumnChange}
      />,
    )
    const frame = screen.getByTestId("soroban-frame")
    const unitsColumn = screen.getByRole("group", { name: /ones column/i })
    Object.defineProperties(frame, {
      clientWidth: { configurable: true, value: 355 },
      scrollWidth: { configurable: true, value: 396 },
    })
    Object.defineProperties(unitsColumn, {
      clientWidth: { configurable: true, value: 44 },
      offsetLeft: { configurable: true, value: 352 },
    })

    rerender(
      <Abacus
        columnStates={states}
        focusedColumnIndex={8}
        onColumnChange={onColumnChange}
      />,
    )
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })

    expect(frame.scrollLeft).toBe(41)

    Object.defineProperty(frame, "clientWidth", { configurable: true, value: 396 })
    window.dispatchEvent(new Event("resize"))
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(frame.scrollLeft).toBe(0)

    Object.defineProperty(frame, "clientWidth", { configurable: true, value: 355 })
    window.dispatchEvent(new Event("resize"))
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(frame.scrollLeft).toBe(41)
  })
})
