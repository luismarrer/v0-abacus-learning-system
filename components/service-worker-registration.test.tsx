// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ServiceWorkerRegistration } from "./service-worker-registration"

const originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, "serviceWorker")
const originalReadyState = Object.getOwnPropertyDescriptor(document, "readyState")

function setServiceWorker(value?: { register: ReturnType<typeof vi.fn> }) {
  if (!value) {
    Reflect.deleteProperty(navigator, "serviceWorker")
    return
  }

  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value,
  })
}

function setReadyState(value: DocumentReadyState) {
  Object.defineProperty(document, "readyState", {
    configurable: true,
    value,
  })
}

afterEach(() => {
  cleanup()
  if (originalServiceWorker) {
    Object.defineProperty(navigator, "serviceWorker", originalServiceWorker)
  } else {
    Reflect.deleteProperty(navigator, "serviceWorker")
  }
  if (originalReadyState) {
    Object.defineProperty(document, "readyState", originalReadyState)
  } else {
    Reflect.deleteProperty(document, "readyState")
  }
})

describe("ServiceWorkerRegistration", () => {
  it("does nothing when service workers are unsupported", () => {
    setServiceWorker()
    setReadyState("loading")

    render(<ServiceWorkerRegistration />)
    window.dispatchEvent(new Event("load"))

    expect("serviceWorker" in navigator).toBe(false)
  })

  it("registers once after the page load event", () => {
    const register = vi.fn().mockResolvedValue(undefined)
    setServiceWorker({ register })
    setReadyState("loading")

    render(<ServiceWorkerRegistration />)
    expect(register).not.toHaveBeenCalled()

    window.dispatchEvent(new Event("load"))

    expect(register).toHaveBeenCalledOnce()
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" })
  })

  it("absorbs a registration rejection after an already completed load", async () => {
    const register = vi.fn().mockRejectedValue(new Error("blocked"))
    setServiceWorker({ register })
    setReadyState("complete")

    render(<ServiceWorkerRegistration />)
    await act(async () => {
      await Promise.resolve()
    })

    expect(register).toHaveBeenCalledOnce()
  })
})
