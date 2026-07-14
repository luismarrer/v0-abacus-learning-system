"use client"

import { useState, useCallback, useEffect } from "react"
import { Abacus, type SorobanState } from "@/components/abacus"
import { BinaryAbacus, type BinaryState } from "@/components/binary-abacus"
import { NumberDisplay } from "@/components/number-display"
import { BinaryNumberDisplay } from "@/components/binary-number-display"
import { TrainingMode } from "@/components/training-mode"
import { InfoPanel } from "@/components/info-panel"
import { SorobanThemeProvider } from "@/components/soroban-theme-provider"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { LandscapePrompt } from "@/components/landscape-prompt"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { RotateCcw, BookOpen, Zap, Binary, BarChart2, GraduationCap } from "lucide-react"
import { useAudioSynth } from "@/hooks/use-audio-synth"
import { StatsDashboard, type SessionLog } from "@/components/stats-dashboard"
import { TutorialMode } from "@/components/tutorial-mode"
import {
  calculateTotal,
  numberToSorobanStates,
  calculateBinaryTotal,
  numberToBinaryState
} from "@/lib/abacus-math"

// Initial state: all beads inactive
const initialColumnStates: SorobanState[] = [
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
]

// Initial binary state: 8 bits all off
const initialBinaryState: BinaryState = [false, false, false, false, false, false, false, false]

function SorobanApp() {
  const [columnStates, setColumnStates] = useState<SorobanState[]>(initialColumnStates)
  const [binaryBits, setBinaryBits] = useState<BinaryState>(initialBinaryState)
  const [isBinaryMode, setIsBinaryMode] = useState(false)
  const [mode, setMode] = useState<"explore" | "training" | "stats" | "tutorial">("explore")
  const [focusedColumnIndex, setFocusedColumnIndex] = useState<number | null>(3)
  const { playBeadClack } = useAudioSynth()

  // Calculate current number from column states
  const currentNumber = calculateTotal(columnStates)

  // Calculate current number from binary bits
  const currentBinaryNumber = calculateBinaryTotal(binaryBits)



  const handleColumnChange = useCallback((columnIndex: number, state: SorobanState) => {
    const oldState = columnStates[columnIndex]
    const newStates = [...columnStates]
    newStates[columnIndex] = state
    setColumnStates(newStates)

    if (oldState.heaven !== state.heaven) {
      playBeadClack("heaven")
    } else if (oldState.earth !== state.earth) {
      playBeadClack("earth")
    }
  }, [columnStates, playBeadClack])

  const handleBitToggle = useCallback((bitIndex: number) => {
    const newBits = [...binaryBits]
    newBits[bitIndex] = !newBits[bitIndex]
    setBinaryBits(newBits)
    playBeadClack("soft")
  }, [binaryBits, playBeadClack])

  const handleReset = useCallback(() => {
    if (isBinaryMode) {
      setBinaryBits([...initialBinaryState])
    } else {
      setColumnStates(initialColumnStates.map(s => ({ ...s })))
    }
  }, [isBinaryMode])

  // Training mode: set up a challenge with target (and optionally starting number for addition)
  const handleNewChallenge = useCallback((target: number, startingNumber?: number) => {
    if (isBinaryMode) {
      setBinaryBits(numberToBinaryState(0)) // start challenge from 0
    } else {
      if (startingNumber !== undefined) {
        // Addition mode: start with the starting number already set
        setColumnStates(numberToSorobanStates(startingNumber))
      } else {
        // Represent mode: start from zero
        setColumnStates(initialColumnStates.map(s => ({ ...s })))
      }
    }
  }, [isBinaryMode])

  const handleSessionEnd = useCallback((sessionData: {
    mode: string
    correctCount: number
    totalCount: number
    averageTimeMs: number
    bestTimeMs: number
  }) => {
    const newSession: SessionLog = {
      id: `sess_${Date.now()}`,
      timestamp: Date.now(),
      ...sessionData
    }

    const stored = localStorage.getItem("soroban-learning-stats-v1")
    let history: SessionLog[] = []
    if (stored) {
      try {
        history = JSON.parse(stored)
      } catch (e) {
        console.error("Failed to parse history", e)
      }
    }
    history.unshift(newSession)
    localStorage.setItem("soroban-learning-stats-v1", JSON.stringify(history))
  }, [])

  // Global Keyboard Event Listener for Navigation & Input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore key events when the user is typing in forms/inputs
      const activeEl = document.activeElement
      if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) {
        return
      }

      if (e.key.toLowerCase() === "r") {
        e.preventDefault()
        handleReset()
        return
      }

      const maxIndex = isBinaryMode ? 7 : 3

      if (e.key === "ArrowLeft") {
        e.preventDefault()
        setFocusedColumnIndex((prev) => {
          if (prev === null) return 0
          return prev > 0 ? prev - 1 : maxIndex
        })
        return
      }

      if (e.key === "ArrowRight") {
        e.preventDefault()
        setFocusedColumnIndex((prev) => {
          if (prev === null) return 0
          return prev < maxIndex ? prev + 1 : 0
        })
        return
      }

      if (focusedColumnIndex !== null) {
        if (isBinaryMode) {
          if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === " " || e.key === "Enter") {
            e.preventDefault()
            handleBitToggle(focusedColumnIndex)
            return
          }
          if (e.key === "0") {
            e.preventDefault()
            if (binaryBits[focusedColumnIndex]) {
              handleBitToggle(focusedColumnIndex)
            }
            // Auto-advance
            setFocusedColumnIndex((prev) => (prev! < 7 ? prev! + 1 : 0))
            return
          }
          if (e.key === "1") {
            e.preventDefault()
            if (!binaryBits[focusedColumnIndex]) {
              handleBitToggle(focusedColumnIndex)
            }
            // Auto-advance
            setFocusedColumnIndex((prev) => (prev! < 7 ? prev! + 1 : 0))
            return
          }
        } else {
          if (e.key === "ArrowUp") {
            e.preventDefault()
            const current = columnStates[focusedColumnIndex]
            handleColumnChange(focusedColumnIndex, { ...current, heaven: !current.heaven })
            return
          }
          if (e.key === "ArrowDown") {
            e.preventDefault()
            const current = columnStates[focusedColumnIndex]
            if (current.earth < 4) {
              handleColumnChange(focusedColumnIndex, { ...current, earth: current.earth + 1 })
            }
            return
          }
          if (e.key === "s" || e.key === "S") {
            e.preventDefault()
            const current = columnStates[focusedColumnIndex]
            if (current.earth > 0) {
              handleColumnChange(focusedColumnIndex, { ...current, earth: current.earth - 1 })
            }
            return
          }
          if (e.key >= "0" && e.key <= "9") {
            e.preventDefault()
            const val = parseInt(e.key, 10)
            handleColumnChange(focusedColumnIndex, {
              heaven: val >= 5,
              earth: val >= 5 ? val - 5 : val
            })
            // Auto-advance
            setFocusedColumnIndex((prev) => (prev! < 3 ? prev! + 1 : 0))
            return
          }
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [focusedColumnIndex, isBinaryMode, columnStates, binaryBits, handleColumnChange, handleBitToggle, handleReset])

  return (
    <main className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <header className="text-center space-y-4 relative">
          <div className="absolute right-0 top-0">
            <ThemeSwitcher />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">
            {isBinaryMode ? "Binary Learning System" : "Soroban Learning System"}
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            {isBinaryMode 
              ? "Learn binary numbers! Toggle bits on and off to represent numbers in base-2."
              : "Learn to use the traditional Japanese abacus. Move beads toward the bar to count!"
            }
          </p>
          
          {/* Binary Mode Toggle */}
          <div className="flex items-center justify-center gap-3 pt-2">
            <Label htmlFor="binary-mode" className="text-sm font-medium text-muted-foreground">
              Soroban
            </Label>
            <Switch
              id="binary-mode"
              checked={isBinaryMode}
              onCheckedChange={(checked) => {
                setIsBinaryMode(checked)
                setFocusedColumnIndex(checked ? 7 : 3)
                handleReset()
              }}
            />
            <Label htmlFor="binary-mode" className="text-sm font-medium flex items-center gap-1.5 text-muted-foreground">
              <Binary className="w-4 h-4" />
              Binary
            </Label>
          </div>
        </header>

        {/* Mode Tabs */}
        <Tabs value={mode} onValueChange={(v) => setMode(v as "explore" | "training" | "stats" | "tutorial")} className="w-full">
          <TabsList className="grid w-full max-w-lg mx-auto grid-cols-4">
            <TabsTrigger value="explore" className="gap-2">
              <BookOpen className="w-4 h-4" />
              Explore
            </TabsTrigger>
            <TabsTrigger value="tutorial" className="gap-2">
              <GraduationCap className="w-4 h-4" />
              Tutorial
            </TabsTrigger>
            <TabsTrigger value="training" className="gap-2">
              <Zap className="w-4 h-4" />
              Training
            </TabsTrigger>
            <TabsTrigger value="stats" className="gap-2">
              <BarChart2 className="w-4 h-4" />
              Stats
            </TabsTrigger>
          </TabsList>

          <TabsContent value="explore" className="mt-6">
            <div className="grid md:grid-cols-[1fr_auto] gap-6 items-start">
              <div className="space-y-6">
                {/* Current Number Display */}
                {isBinaryMode ? (
                  <BinaryNumberDisplay bits={binaryBits} className="py-4" />
                ) : (
                  <NumberDisplay number={currentNumber} showExpanded className="py-4" />
                )}

                {/* Abacus */}
                {isBinaryMode ? (
                  <BinaryAbacus
                    bits={binaryBits}
                    onBitToggle={handleBitToggle}
                    focusedBitIndex={focusedColumnIndex}
                  />
                ) : (
                  <Abacus
                    columnStates={columnStates}
                    onColumnChange={handleColumnChange}
                    focusedColumnIndex={focusedColumnIndex}
                  />
                )}

                {/* Reset Button */}
                <div className="flex justify-center">
                  <Button variant="outline" onClick={handleReset} className="gap-2">
                    <RotateCcw className="w-4 h-4" />
                    Reset {isBinaryMode ? "Bits" : "Soroban"}
                  </Button>
                </div>
              </div>

              {/* Info Panel - Desktop */}
              {!isBinaryMode && (
                <div className="hidden md:block">
                  <InfoPanel />
                </div>
              )}
            </div>

            {/* Info Panel - Mobile */}
            {!isBinaryMode && (
              <div className="md:hidden mt-6">
                <InfoPanel />
              </div>
            )}
          </TabsContent>

          <TabsContent value="training" className="mt-6">
            <div className="space-y-6">
              {/* Training Mode Controls */}
              <TrainingMode
                currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
                isBinaryMode={isBinaryMode}
                maxNumber={isBinaryMode ? 255 : 9999}
                onNewChallenge={handleNewChallenge}
                onReset={handleReset}
                onSessionEnd={handleSessionEnd}
              />

              {/* Current Number Display */}
              {isBinaryMode ? (
                <BinaryNumberDisplay bits={binaryBits} className="py-4" />
              ) : (
                <NumberDisplay
                  number={currentNumber}
                  showExpanded
                  className="py-4"
                />
              )}

              {/* Abacus */}
              {isBinaryMode ? (
                <BinaryAbacus
                  bits={binaryBits}
                  onBitToggle={handleBitToggle}
                  focusedBitIndex={focusedColumnIndex}
                />
              ) : (
                <Abacus
                  columnStates={columnStates}
                  onColumnChange={handleColumnChange}
                  focusedColumnIndex={focusedColumnIndex}
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="tutorial" className="mt-6">
            <div className="space-y-6">
              <TutorialMode
                currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
                isBinaryMode={isBinaryMode}
                columnStates={columnStates}
                binaryBits={binaryBits}
                onSetColumnStates={setColumnStates}
                onSetBinaryBits={setBinaryBits}
                onSetBinaryMode={setIsBinaryMode}
                onSetFocusedIndex={setFocusedColumnIndex}
              />

              {/* Current Number Display */}
              {isBinaryMode ? (
                <BinaryNumberDisplay bits={binaryBits} className="py-4" />
              ) : (
                <NumberDisplay
                  number={currentNumber}
                  showExpanded
                  className="py-4"
                />
              )}

              {/* Abacus */}
              {isBinaryMode ? (
                <BinaryAbacus
                  bits={binaryBits}
                  onBitToggle={handleBitToggle}
                  focusedBitIndex={focusedColumnIndex}
                />
              ) : (
                <Abacus
                  columnStates={columnStates}
                  onColumnChange={handleColumnChange}
                  focusedColumnIndex={focusedColumnIndex}
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="stats" className="mt-6">
            <StatsDashboard />
          </TabsContent>
        </Tabs>
      </div>

      {/* Landscape prompt for mobile */}
      <LandscapePrompt />
    </main>
  )
}

export default function AbacusLearningSystem() {
  return (
    <SorobanThemeProvider>
      <SorobanApp />
    </SorobanThemeProvider>
  )
}
