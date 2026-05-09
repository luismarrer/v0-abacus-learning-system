"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

export type SorobanTheme = "classic-wood" | "minimal-light" | "dark-focus"

interface SorobanThemeContextType {
  theme: SorobanTheme
  setTheme: (theme: SorobanTheme) => void
}

const SorobanThemeContext = createContext<SorobanThemeContextType | undefined>(undefined)

export function SorobanThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<SorobanTheme>("classic-wood")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const stored = localStorage.getItem("soroban-theme") as SorobanTheme | null
    if (stored && ["classic-wood", "minimal-light", "dark-focus"].includes(stored)) {
      setTheme(stored)
    }
  }, [])

  useEffect(() => {
    if (!mounted) return
    
    const root = document.documentElement
    
    // Remove all theme classes
    root.classList.remove("theme-classic-wood", "theme-minimal-light", "theme-dark-focus")
    
    // Add current theme class
    root.classList.add(`theme-${theme}`)
    
    // Store preference
    localStorage.setItem("soroban-theme", theme)
  }, [theme, mounted])

  if (!mounted) {
    return <>{children}</>
  }

  return (
    <SorobanThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </SorobanThemeContext.Provider>
  )
}

export function useSorobanTheme() {
  const context = useContext(SorobanThemeContext)
  if (!context) {
    throw new Error("useSorobanTheme must be used within a SorobanThemeProvider")
  }
  return context
}
