"use client"

import { useState, useCallback, useEffect } from "react"
import { Abacus, type SorobanState } from "@/components/abacus"
import { NumberDisplay } from "@/components/number-display"
import { PracticeMode } from "@/components/practice-mode"
import { InfoPanel } from "@/components/info-panel"
import { SorobanThemeProvider } from "@/components/soroban-theme-provider"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RotateCcw, BookOpen, Target } from "lucide-react"

// Initial state: all beads inactive
const initialColumnStates: SorobanState[] = [
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
]

// Calculate column value from soroban state (heaven = 5, each earth = 1)
function getColumnValue(state: SorobanState): number {
  return (state.heaven ? 5 : 0) + state.earth
}

// Calculate total number from all column states
function calculateTotal(states: SorobanState[]): number {
  const multipliers = [1000, 100, 10, 1]
  return states.reduce((total, state, index) => {
    return total + getColumnValue(state) * multipliers[index]
  }, 0)
}

// Convert a number to soroban column states
function numberToSorobanStates(num: number): SorobanState[] {
  const digits = [
    Math.floor(num / 1000) % 10,
    Math.floor(num / 100) % 10,
    Math.floor(num / 10) % 10,
    num % 10,
  ]
  
  return digits.map(digit => ({
    heaven: digit >= 5,
    earth: digit >= 5 ? digit - 5 : digit,
  }))
}

function SorobanApp() {
  const [columnStates, setColumnStates] = useState<SorobanState[]>(initialColumnStates)
  const [mode, setMode] = useState<"explore" | "practice">("explore")
  const [targetNumber, setTargetNumber] = useState<number | null>(null)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [streak, setStreak] = useState(0)
  const [showSuccess, setShowSuccess] = useState(false)

  // Calculate current number from column states
  const currentNumber = calculateTotal(columnStates)

  // Calculate column statuses for visual feedback
  const getColumnStatuses = useCallback((): ("neutral" | "correct" | "incorrect")[] => {
    if (mode !== "practice" || targetNumber === null || isCorrect === null) {
      return ["neutral", "neutral", "neutral", "neutral"]
    }

    const targetStates = numberToSorobanStates(targetNumber)
    
    return columnStates.map((state, index) => {
      const targetState = targetStates[index]
      if (state.heaven === targetState.heaven && state.earth === targetState.earth) {
        return "correct"
      }
      return "incorrect"
    })
  }, [mode, targetNumber, isCorrect, columnStates])

  const handleColumnChange = (columnIndex: number, state: SorobanState) => {
    const newStates = [...columnStates]
    newStates[columnIndex] = state
    setColumnStates(newStates)
    setIsCorrect(null) // Reset feedback when user changes beads
  }

  const handleReset = () => {
    setColumnStates(initialColumnStates.map(s => ({ ...s })))
    setIsCorrect(null)
  }

  const generateNewChallenge = () => {
    // Generate a random number between 1 and 9999
    const newTarget = Math.floor(Math.random() * 9999) + 1
    setTargetNumber(newTarget)
    setIsCorrect(null)
    handleReset()
  }

  const checkAnswer = () => {
    const correct = currentNumber === targetNumber
    setIsCorrect(correct)
    if (correct) {
      setStreak((s) => s + 1)
      setShowSuccess(true)
    } else {
      setStreak(0)
    }
  }

  // Success animation effect
  useEffect(() => {
    if (showSuccess) {
      const timer = setTimeout(() => setShowSuccess(false), 2000)
      return () => clearTimeout(timer)
    }
  }, [showSuccess])

  return (
    <main className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <header className="text-center space-y-2 relative">
          <div className="absolute right-0 top-0">
            <ThemeSwitcher />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">
            Soroban Learning System
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Learn to use the traditional Japanese abacus. Move beads toward the bar to count!
          </p>
        </header>

        {/* Mode Tabs */}
        <Tabs value={mode} onValueChange={(v) => setMode(v as "explore" | "practice")} className="w-full">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
            <TabsTrigger value="explore" className="gap-2">
              <BookOpen className="w-4 h-4" />
              Explore
            </TabsTrigger>
            <TabsTrigger value="practice" className="gap-2">
              <Target className="w-4 h-4" />
              Practice
            </TabsTrigger>
          </TabsList>

          <TabsContent value="explore" className="mt-6">
            <div className="grid md:grid-cols-[1fr_auto] gap-6 items-start">
              <div className="space-y-6">
                {/* Current Number Display */}
                <NumberDisplay number={currentNumber} showExpanded className="py-4" />

                {/* Abacus */}
                <Abacus
                  columnStates={columnStates}
                  onColumnChange={handleColumnChange}
                />

                {/* Reset Button */}
                <div className="flex justify-center">
                  <Button variant="outline" onClick={handleReset} className="gap-2">
                    <RotateCcw className="w-4 h-4" />
                    Reset Soroban
                  </Button>
                </div>
              </div>

              {/* Info Panel - Desktop */}
              <div className="hidden md:block">
                <InfoPanel />
              </div>
            </div>

            {/* Info Panel - Mobile */}
            <div className="md:hidden mt-6">
              <InfoPanel />
            </div>
          </TabsContent>

          <TabsContent value="practice" className="mt-6">
            <div className="space-y-6">
              {/* Practice Mode Controls */}
              <PracticeMode
                targetNumber={targetNumber}
                isCorrect={isCorrect}
                onNewChallenge={generateNewChallenge}
                onCheckAnswer={checkAnswer}
                currentNumber={currentNumber}
                streak={streak}
              />

              {/* Current Number Display */}
              <NumberDisplay
                number={currentNumber}
                showExpanded
                isCorrect={isCorrect}
                className="py-4"
              />

              {/* Success Animation Overlay */}
              {showSuccess && (
                <div className="fixed inset-0 pointer-events-none flex items-center justify-center z-50">
                  <div className="text-6xl animate-bounce">&#127881;</div>
                </div>
              )}

              {/* Abacus */}
              <Abacus
                columnStates={columnStates}
                onColumnChange={handleColumnChange}
                columnStatuses={getColumnStatuses()}
              />

              {/* Reset Button */}
              <div className="flex justify-center">
                <Button variant="outline" onClick={handleReset} className="gap-2">
                  <RotateCcw className="w-4 h-4" />
                  Reset Soroban
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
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
