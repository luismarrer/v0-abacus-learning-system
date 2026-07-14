"use client"

import { useEffect } from "react"

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return

    const register = () => {
      try {
        void navigator.serviceWorker.register("/sw.js", { scope: "/" })
          .catch(() => undefined)
      } catch {
        // Registration can fail synchronously in restricted browser contexts.
      }
    }

    if (document.readyState === "complete") {
      register()
      return
    }

    window.addEventListener("load", register, { once: true })
    return () => window.removeEventListener("load", register)
  }, [])

  return null
}
