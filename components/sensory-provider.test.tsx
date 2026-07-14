// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { SensorySettingsProvider, useSensorySettings } from "./sensory-provider"

const originalVibrate = Object.getOwnPropertyDescriptor(navigator, "vibrate")
const originalLocalStorage = Object.getOwnPropertyDescriptor(window, "localStorage")
const storage = new Map<string, string>()
const memoryStorage: Storage = {
  get length() {
    return storage.size
  },
  clear: () => storage.clear(),
  getItem: (key) => storage.get(key) ?? null,
  key: (index) => [...storage.keys()][index] ?? null,
  removeItem: (key) => storage.delete(key),
  setItem: (key, value) => storage.set(key, String(value)),
}

beforeAll(() => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: memoryStorage,
  })
})

afterEach(() => {
  cleanup()
  storage.clear()
  vi.restoreAllMocks()
})

afterAll(() => {
  if (originalVibrate) {
    Object.defineProperty(navigator, "vibrate", originalVibrate)
  } else {
    Reflect.deleteProperty(navigator, "vibrate")
  }
  if (originalLocalStorage) {
    Object.defineProperty(window, "localStorage", originalLocalStorage)
  } else {
    Reflect.deleteProperty(window, "localStorage")
  }
})

function Harness() {
  const { hapticsSupported, pulseHaptic } = useSensorySettings()
  return (
    <>
      <output aria-label="Vibration support">{hapticsSupported ? "supported" : "unavailable"}</output>
      <button type="button" onClick={() => pulseHaptic(8)}>Pulse</button>
    </>
  )
}

function renderHarness() {
  return render(
    <SensorySettingsProvider>
      <Harness />
    </SensorySettingsProvider>,
  )
}

describe("SensorySettingsProvider", () => {
  it("requires a callable vibration API before offering haptics", async () => {
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: undefined,
    })

    renderHarness()

    await waitFor(() => expect(screen.getByRole("status", {
      name: /vibration support/i,
    }).textContent).toBe("unavailable"))
    expect(() => fireEvent.click(screen.getByRole("button", { name: /pulse/i }))).not.toThrow()
  })

  it("uses supported haptics and contains browser-level vibration errors", async () => {
    const vibrate = vi.fn(() => {
      throw new Error("blocked")
    })
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: vibrate,
    })

    renderHarness()
    await waitFor(() => expect(screen.getByRole("status", {
      name: /vibration support/i,
    }).textContent).toBe("supported"))

    expect(() => fireEvent.click(screen.getByRole("button", { name: /pulse/i }))).not.toThrow()
    expect(vibrate).toHaveBeenCalledWith(8)
  })
})
