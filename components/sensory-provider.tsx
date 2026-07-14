"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

interface SensorySettingsContextValue {
  soundEnabled: boolean
  hapticsEnabled: boolean
  hapticsSupported: boolean
  setSoundEnabled: (enabled: boolean) => void
  setHapticsEnabled: (enabled: boolean) => void
  pulseHaptic: (pattern?: number | number[]) => void
}

const SensorySettingsContext = createContext<SensorySettingsContextValue | null>(null)

export function SensorySettingsProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [hapticsEnabled, setHapticsEnabled] = useState(true)
  const [hapticsSupported, setHapticsSupported] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    try {
      setHapticsSupported(typeof navigator.vibrate === "function")
    } catch {
      setHapticsSupported(false)
    }
    try {
      setSoundEnabled(window.localStorage.getItem("soroban-sound") !== "off")
      setHapticsEnabled(window.localStorage.getItem("soroban-haptics") !== "off")
    } catch {
      // Sensory controls still work for the current session when storage is blocked.
    }
  }, [])

  useEffect(() => {
    if (!mounted) return
    try {
      window.localStorage.setItem("soroban-sound", soundEnabled ? "on" : "off")
    } catch {
      // Ignore storage restrictions; the in-memory setting remains authoritative.
    }
  }, [mounted, soundEnabled])

  useEffect(() => {
    if (!mounted) return
    try {
      window.localStorage.setItem("soroban-haptics", hapticsEnabled ? "on" : "off")
    } catch {
      // Ignore storage restrictions; the in-memory setting remains authoritative.
    }
  }, [hapticsEnabled, mounted])

  const pulseHaptic = useCallback((pattern: number | number[] = 8) => {
    if (!hapticsEnabled || !hapticsSupported) return
    try {
      if (typeof navigator.vibrate === "function") navigator.vibrate(pattern)
    } catch {
      // Treat blocked vibration like any other unavailable optional feedback.
    }
  }, [hapticsEnabled, hapticsSupported])

  const value = useMemo(() => ({
    soundEnabled,
    hapticsEnabled,
    hapticsSupported,
    setSoundEnabled,
    setHapticsEnabled,
    pulseHaptic,
  }), [hapticsEnabled, hapticsSupported, pulseHaptic, soundEnabled])

  return (
    <SensorySettingsContext.Provider value={value}>
      {children}
    </SensorySettingsContext.Provider>
  )
}

export function useSensorySettings() {
  const context = useContext(SensorySettingsContext)
  if (!context) {
    throw new Error("useSensorySettings must be used within a SensorySettingsProvider")
  }
  return context
}
