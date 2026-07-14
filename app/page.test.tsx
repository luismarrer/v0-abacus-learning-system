// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import AbacusLearningSystem from "./page"

class MockPointerEvent extends MouseEvent {
  readonly pointerId: number
  readonly pointerType: string

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
    this.pointerType = init.pointerType ?? "touch"
  }
}

const originalOffsetParent = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "offsetParent",
)
const originalResizeObserver = window.ResizeObserver
const originalPointerEvent = window.PointerEvent
const originalSetPointerCapture = HTMLElement.prototype.setPointerCapture
const localStorageDescriptor = Object.getOwnPropertyDescriptor(window, "localStorage")
const storageValues = new Map<string, string>()
const memoryStorage: Storage = {
  get length() {
    return storageValues.size
  },
  clear: () => storageValues.clear(),
  getItem: (key) => storageValues.get(key) ?? null,
  key: (index) => [...storageValues.keys()][index] ?? null,
  removeItem: (key) => storageValues.delete(key),
  setItem: (key, value) => storageValues.set(key, String(value)),
}

async function waitForTutorialStep(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  })
}

beforeAll(() => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: memoryStorage,
  })
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get() {
      return this.parentElement
    },
  })
  window.ResizeObserver = class ResizeObserver {
    constructor(private callback: ResizeObserverCallback) {}
    disconnect() {}
    observe(target: Element) {
      this.callback([{
        borderBoxSize: [],
        contentBoxSize: [],
        contentRect: {
          bottom: 256,
          height: 256,
          left: 0,
          right: 800,
          top: 0,
          width: 800,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        },
        devicePixelContentBoxSize: [],
        target,
      }], this)
    }
    unobserve() {}
  }
  window.PointerEvent = MockPointerEvent as unknown as typeof PointerEvent
  HTMLElement.prototype.setPointerCapture = vi.fn()
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

afterAll(() => {
  window.ResizeObserver = originalResizeObserver
  window.PointerEvent = originalPointerEvent
  HTMLElement.prototype.setPointerCapture = originalSetPointerCapture
  if (localStorageDescriptor) {
    Object.defineProperty(window, "localStorage", localStorageDescriptor)
  }
  if (originalOffsetParent) {
    Object.defineProperty(HTMLElement.prototype, "offsetParent", originalOffsetParent)
  } else {
    Object.defineProperty(HTMLElement.prototype, "offsetParent", {
      configurable: true,
      get: () => null,
    })
  }
})

describe("SorobanApp interaction safeguards", () => {
  it("does not clear work when the active instrument segment is pressed again", () => {
    render(<AbacusLearningSystem />)
    const onesBead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    fireEvent.click(onesBead)
    expect(onesBead.getAttribute("aria-pressed")).toBe("true")

    fireEvent.click(screen.getByRole("button", { name: "Soroban" }))
    expect(screen.getByRole("button", { name: /ones earth bead 1 of 4/i })
      .getAttribute("aria-pressed")).toBe("true")
  })

  it("keeps number-key entry on the explicitly focused rod", () => {
    render(<AbacusLearningSystem />)
    const onesBead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })
    fireEvent.focus(onesBead)

    fireEvent.keyDown(onesBead, { key: "3" })
    fireEvent.keyDown(onesBead, { key: "4" })

    expect(screen.getByRole("group", { name: /ones column, digit 4/i })).toBeTruthy()
    expect(screen.getByRole("group", { name: /hundred millions column, digit 0/i })).toBeTruthy()
  })

  it("keeps instrument focus after Clear and ignores repeated toggle keys", () => {
    render(<AbacusLearningSystem />)
    const onesHeaven = screen.getByRole("button", { name: /ones heaven bead/i })
    onesHeaven.focus()

    fireEvent.keyDown(onesHeaven, { key: "ArrowUp" })
    fireEvent.keyDown(onesHeaven, { key: "ArrowUp", repeat: true })
    expect(screen.getByRole("group", { name: /ones column, digit 5/i })).toBeTruthy()

    fireEvent.keyDown(onesHeaven, { key: "r" })

    expect(document.activeElement).toBe(onesHeaven)
    expect(screen.getByRole("group", { name: /ones column, digit 0/i })).toBeTruthy()
  })

  it("offers a keyboard-equivalent two-finger pinch", () => {
    render(<AbacusLearningSystem />)
    const onesHeaven = screen.getByRole("button", { name: /ones heaven bead/i })
    fireEvent.focus(onesHeaven)

    fireEvent.keyDown(onesHeaven, { key: "p" })
    fireEvent.keyUp(onesHeaven, { key: "p" })

    expect(screen.getByRole("group", { name: /ones column, digit 6/i })).toBeTruthy()
  })

  it("extends the keyboard pinch through digits seven to nine", () => {
    render(<AbacusLearningSystem />)
    const onesHeaven = screen.getByRole("button", { name: /ones heaven bead/i })
    fireEvent.focus(onesHeaven)

    fireEvent.keyDown(onesHeaven, { key: "p" })
    fireEvent.keyDown(onesHeaven, { key: "ArrowDown" })
    fireEvent.keyDown(onesHeaven, { key: "ArrowDown" })
    fireEvent.keyDown(onesHeaven, { key: "ArrowDown" })
    fireEvent.keyUp(onesHeaven, { key: "p" })

    expect(screen.getByRole("group", { name: /ones column, digit 9/i })).toBeTruthy()
  })

  it("rejects a correct foundational value reached through extra movements", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    await waitForTutorialStep()

    const firstEarth = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })
    const fourthEarth = screen.getByRole("button", { name: /ones earth bead 4 of 4/i })
    fireEvent.click(fourthEarth)
    fireEvent.click(firstEarth)
    fireEvent.click(firstEarth)

    expect(screen.getByRole("group", { name: /ones column, digit 1/i })).toBeTruthy()
    expect(screen.getByText("Reset and retry this movement")).toBeTruthy()
    expect(screen.queryByText("Correct movement")).toBeNull()
  })

  it("does not accept a completed one-finger tap as a pinch partial", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    await user.selectOptions(
      screen.getByRole("combobox", { name: /choose a tutorial lesson/i }),
      "1",
    )
    await waitForTutorialStep()

    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })
    fireEvent.keyDown(heaven, { key: "ArrowUp" })
    await user.click(await screen.findByRole("button", { name: /^next$/i }))
    await waitForTutorialStep()

    fireEvent.pointerDown(heaven, {
      button: 0,
      clientY: 40,
      pointerId: 95,
      pointerType: "touch",
    })
    fireEvent.pointerUp(heaven, {
      button: 0,
      clientY: 42,
      pointerId: 95,
      pointerType: "touch",
    })

    expect(screen.getByRole("group", { name: /ones column, digit 5/i })).toBeTruthy()
    expect(screen.getByText("Reset and retry this movement")).toBeTruthy()
    expect(screen.queryByText("Correct movement")).toBeNull()
  })

  it("keeps an authentic pinch provisional until its second finger finishes", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    await user.selectOptions(
      screen.getByRole("combobox", { name: /choose a tutorial lesson/i }),
      "1",
    )
    await waitForTutorialStep()

    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })
    const earth = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })
    fireEvent.keyDown(heaven, { key: "ArrowUp" })
    await user.click(await screen.findByRole("button", { name: /^next$/i }))
    await waitForTutorialStep()

    fireEvent.pointerDown(heaven, {
      button: 0,
      clientY: 40,
      pointerId: 96,
      pointerType: "touch",
    })
    fireEvent.pointerDown(earth, {
      button: 0,
      clientY: 110,
      pointerId: 97,
      pointerType: "touch",
    })
    fireEvent.pointerMove(heaven, {
      clientY: 80,
      pointerId: 96,
      pointerType: "touch",
    })
    fireEvent.pointerUp(heaven, {
      clientY: 80,
      pointerId: 96,
      pointerType: "touch",
    })

    expect(screen.getByText("Moves 1/2")).toBeTruthy()
    expect(screen.queryByText("Reset and retry this movement")).toBeNull()

    fireEvent.pointerMove(earth, {
      clientY: 70,
      pointerId: 97,
      pointerType: "touch",
    })
    fireEvent.pointerUp(earth, {
      clientY: 70,
      pointerId: 97,
      pointerType: "touch",
    })

    expect(await screen.findByText("Correct movement")).toBeTruthy()
    expect(screen.getByRole("group", { name: /ones column, digit 6/i })).toBeTruthy()
  })

  it("keeps a held keyboard pinch valid while its earth group grows to nine", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    await user.selectOptions(
      screen.getByRole("combobox", { name: /choose a tutorial lesson/i }),
      "1",
    )
    await waitForTutorialStep()

    const heaven = screen.getByRole("button", { name: /ones heaven bead/i })
    fireEvent.keyDown(heaven, { key: "ArrowUp" })
    await user.click(await screen.findByRole("button", { name: /^next$/i }))
    await waitForTutorialStep()

    fireEvent.keyDown(heaven, { key: "p" })
    fireEvent.keyUp(heaven, { key: "p" })
    await user.click(await screen.findByRole("button", { name: /^next$/i }))
    await waitForTutorialStep()

    fireEvent.keyDown(heaven, { key: "p" })
    expect(screen.getByText("Moves 1/2")).toBeTruthy()
    expect(screen.queryByText("Reset and retry this movement")).toBeNull()

    fireEvent.keyDown(heaven, { key: "ArrowDown" })
    fireEvent.keyDown(heaven, { key: "ArrowDown" })
    fireEvent.keyDown(heaven, { key: "ArrowDown" })
    fireEvent.keyUp(heaven, { key: "p" })

    expect(await screen.findByText("Correct movement")).toBeTruthy()
    expect(screen.getByRole("group", { name: /ones column, digit 9/i })).toBeTruthy()
  })

  it("cancels a captured bead gesture when Training is paused", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /training/i }))
    await user.click(screen.getByRole("button", { name: /start practice/i }))
    const bead = screen.getByRole("button", { name: /ones earth bead 1 of 4/i })

    fireEvent.pointerDown(bead, {
      button: 0,
      clientY: 100,
      pointerId: 80,
      pointerType: "touch",
    })
    fireEvent.pointerMove(bead, {
      clientY: 55,
      pointerId: 80,
      pointerType: "touch",
    })
    expect(bead.getAttribute("data-dragging")).toBe("true")

    await user.click(screen.getByRole("button", { name: /^pause$/i }))

    expect(screen.getByRole("button", { name: /^resume$/i })).toBeTruthy()
    expect(bead.getAttribute("data-dragging")).toBe("false")
    fireEvent.pointerUp(bead, {
      clientY: 55,
      pointerId: 80,
      pointerType: "touch",
    })
    expect(screen.getByRole("group", { name: /ones column, digit 0/i })).toBeTruthy()
  })

  it("rejects a held binary pointer after a tutorial reset replaces the bits", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    const lessonPicker = screen.getByRole("combobox", { name: /choose a tutorial lesson/i })
    await user.selectOptions(
      lessonPicker,
      screen.getByRole("option", { name: /binary comparison/i }),
    )
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    const onesBit = screen.getByRole("button", { name: /bit worth 1, currently 0/i })

    fireEvent.pointerDown(onesBit, {
      button: 0,
      pointerId: 81,
      pointerType: "touch",
    })
    fireEvent.click(screen.getByRole("button", { name: /^reset$/i }))
    fireEvent.pointerUp(onesBit, {
      button: 0,
      pointerId: 81,
      pointerType: "touch",
    })
    fireEvent.click(onesBit, { detail: 1 })

    expect(onesBit.getAttribute("aria-pressed")).toBe("false")
  })

  it("disables final-digit shortcuts inside guided lessons", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    const onesHeaven = screen.getByRole("button", { name: /ones heaven bead/i })

    fireEvent.keyDown(onesHeaven, { key: "1" })

    expect(screen.getByRole("group", { name: /ones column, digit 0/i })).toBeTruthy()
    expect(screen.queryByText("Correct movement")).toBeNull()
  })

  it("does not offer vibration when the browser lacks the API", () => {
    render(<AbacusLearningSystem />)

    expect(screen.getByRole("button", { name: /vibration is unavailable/i }))
      .toHaveProperty("disabled", true)
  })

  it("exposes the selected visual theme as a radio choice", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)

    await user.click(screen.getByRole("button", { name: /choose visual theme/i }))
    expect(screen.getByRole("menuitemradio", { name: /classic wood/i })
      .getAttribute("aria-checked")).toBe("true")

    await user.click(screen.getByRole("menuitemradio", { name: /dark mode/i }))
    await user.click(screen.getByRole("button", { name: /choose visual theme/i }))
    expect(screen.getByRole("menuitemradio", { name: /dark mode/i })
      .getAttribute("aria-checked")).toBe("true")
  })

  it("turns the tablet into a guide-free instrument surface and exits with Escape", () => {
    const { container } = render(<AbacusLearningSystem />)

    fireEvent.click(screen.getByRole("button", { name: "Enter instrument focus" }))

    expect(container.querySelector("main")?.getAttribute("data-instrument-focus")).toBe("true")
    expect(screen.getByTestId("soroban-frame").getAttribute("data-show-guides")).toBe("false")
    expect(screen.queryByRole("button", { name: "Hide learning guides" })).toBeNull()

    fireEvent.keyDown(window, { key: "Escape" })

    expect(container.querySelector("main")?.getAttribute("data-instrument-focus")).toBe("false")
    expect(screen.getByTestId("soroban-frame").getAttribute("data-show-guides")).toBe("true")
    expect(screen.getByRole("button", { name: "Enter instrument focus" })).toBeTruthy()
  })

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = render(<AbacusLearningSystem />)
    const results = await axe.run(container, {
      rules: {
        "color-contrast": { enabled: false },
      },
    })

    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  it("gives the tutorial progressbar an accessible name", async () => {
    const user = userEvent.setup()
    const { container } = render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    const results = await axe.run(container, {
      rules: {
        "color-contrast": { enabled: false },
      },
    })

    expect(screen.getByRole("progressbar", { name: /lesson progress/i })).toBeTruthy()
    expect(screen.getByRole("heading", { level: 2, name: /earth beads/i })).toBeTruthy()
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  it("keeps an active Training challenge accessible", async () => {
    const user = userEvent.setup()
    const { container } = render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /training/i }))
    await user.click(screen.getByRole("button", { name: /start practice/i }))

    const results = await axe.run(container, {
      rules: {
        "color-contrast": { enabled: false },
      },
    })

    expect(screen.getByRole("heading", { level: 2, name: /new challenge/i })).toBeTruthy()
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  it("keeps empty Progress state accessible", async () => {
    const user = userEvent.setup()
    const { container } = render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /progress/i }))

    expect(await screen.findByRole("heading", {
      level: 2,
      name: /no history recorded yet/i,
    })).toBeTruthy()
    const results = await axe.run(container, {
      rules: {
        "color-contrast": { enabled: false },
      },
    })
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  it("renders semantically accessible saved progress with the current chart library", async () => {
    const user = userEvent.setup()
    window.localStorage.setItem("soroban-learning-stats-v1", JSON.stringify([{
      id: "test-session",
      timestamp: 1000,
      mode: "Soroban (Represent)",
      correctCount: 3,
      totalCount: 4,
      averageTimeMs: 1200,
      bestTimeMs: 900,
    }]))
    const { container } = render(<AbacusLearningSystem />)

    await user.click(screen.getByRole("tab", { name: /progress/i }))

    expect(await screen.findByRole("heading", { level: 2, name: "History Log" })).toBeTruthy()
    expect(screen.getAllByText("75%")).toHaveLength(2)
    expect(screen.getByRole("table", { name: /saved practice session history/i })).toBeTruthy()
    const historyScroller = screen.getByRole("region", {
      name: /scrollable saved practice session history/i,
    })
    expect(historyScroller.getAttribute("tabindex")).toBe("0")
    expect(historyScroller.className).toContain("focus-visible:outline-2")
    expect(screen.getByRole("application", { name: /solve time trend chart/i })).toBeTruthy()
    expect(screen.getByRole("application", { name: /session accuracy chart/i })).toBeTruthy()

    const results = await axe.run(container, {
      rules: {
        "color-contrast": { enabled: false },
      },
    })
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  it("can complete a grouped complement using only keyboard commands", async () => {
    const user = userEvent.setup()
    render(<AbacusLearningSystem />)
    await user.click(screen.getByRole("tab", { name: /tutorial/i }))
    await user.selectOptions(
      screen.getByRole("combobox", { name: /choose a tutorial lesson/i }),
      "4",
    )
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })

    const onesHeaven = screen.getByRole("button", { name: /ones heaven bead/i })
    fireEvent.focus(onesHeaven)
    fireEvent.keyDown(onesHeaven, { key: "ArrowUp" })
    fireEvent.keyDown(onesHeaven, { key: "s" })
    fireEvent.keyDown(onesHeaven, { key: "s" })

    expect(await screen.findByText("Correct movement")).toBeTruthy()
    expect(screen.getByRole("group", { name: /ones column, digit 7/i })).toBeTruthy()
  })
})
