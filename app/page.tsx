"use client"

import { useState, useCallback, useEffect } from "react"
import { Abacus, type SorobanState } from "@/components/abacus"
import { BinaryAbacus, type BinaryState } from "@/components/binary-abacus"
import { NumberDisplay } from "@/components/number-display"
import { BinaryNumberDisplay } from "@/components/binary-number-display"
import { PracticeMode } from "@/components/practice-mode"
import { InfoPanel } from "@/components/info-panel"
import { SorobanThemeProvider } from "@/components/soroban-theme-provider"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { RotateCcw, BookOpen, Target, Binary } from "lucide-react"

// Initial state: all beads inactive
const initialColumnStates: SorobanState[] = [
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
  { heaven: false, earth: 0 },
]

// Initial binary state: 8 bits all off
const initialBinaryState: BinaryState = [false, false, false, false, false, false, false, false]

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
  const [binaryBits, setBinaryBits] = useState<BinaryState>(initialBinaryState)
  const [isBinaryMode, setIsBinaryMode] = useState(false)
  const [mode, setMode] = useState<"explore" | "practice">("explore")
  const [targetNumber, setTargetNumber] = useState<number | null>(null)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [streak, setStreak] = useState(0)
  const [showSuccess, setShowSuccess] = useState(false)

  // Calculate current number from column states
  const currentNumber = calculateTotal(columnStates)

  // Calculate current number from binary bits
  const currentBinaryNumber = binaryBits.reduce((acc, bit, index) => {
    const power = binaryBits.length - 1 - index
    return acc + (bit ? Math.pow(2, power) : 0)
  }, 0)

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

  const handleBitToggle = (bitIndex: number) => {
    const newBits = [...binaryBits]
    newBits[bitIndex] = !newBits[bitIndex]
    setBinaryBits(newBits)
    setIsCorrect(null)
  }

  const handleReset = () => {
    if (isBinaryMode) {
      setBinaryBits([...initialBinaryState])
    } else {
      setColumnStates(initialColumnStates.map(s => ({ ...s })))
    }
    setIsCorrect(null)
  }

  const generateNewChallenge = () => {
    if (isBinaryMode) {
      // For binary mode: generate a random number between 1 and 255 (8 bits)
      const newTarget = Math.floor(Math.random() * 255) + 1
      setTargetNumber(newTarget)
      setBinaryBits([...initialBinaryState])
    } else {
      // Generate a random number between 1 and 9999
      const newTarget = Math.floor(Math.random() * 9999) + 1
      setTargetNumber(newTarget)
      setColumnStates(initialColumnStates.map(s => ({ ...s })))
    }
    setIsCorrect(null)
  }

  const checkAnswer = () => {
    const currentValue = isBinaryMode ? currentBinaryNumber : currentNumber
    const correct = currentValue === targetNumber
    setIsCorrect(correct)
    if (correct) {
      setStreak((s) => s + 1)
      setShowSuccess(true)
    } else {
      setStreak(0)
    }
  }

  // Get binary column statuses for visual feedback in practice mode
  const getBinaryColumnStatuses = useCallback((): ("neutral" | "correct" | "incorrect")[] => {
    if (mode !== "practice" || targetNumber === null || isCorrect === null) {
      return Array(8).fill("neutral")
    }

    // Convert target to binary array
    const targetBits = Array(8).fill(false).map((_, i) => {
      const power = 7 - i
      return ((targetNumber >> power) & 1) === 1
    })

    return binaryBits.map((bit, index) => {
      if (bit === targetBits[index]) {
        return "correct"
      }
      return "incorrect"
    })
  }, [mode, targetNumber, isCorrect, binaryBits])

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
                setTargetNumber(null)
                setIsCorrect(null)
                setStreak(0)
              }}
            />
            <Label htmlFor="binary-mode" className="text-sm font-medium flex items-center gap-1.5 text-muted-foreground">
              <Binary className="w-4 h-4" />
              Binary
            </Label>
          </div>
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
                  />
                ) : (
                  <Abacus
                    columnStates={columnStates}
                    onColumnChange={handleColumnChange}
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

          <TabsContent value="practice" className="mt-6">
            <div className="space-y-6">
              {/* Practice Mode Controls */}
              <PracticeMode
                targetNumber={targetNumber}
                isCorrect={isCorrect}
                onNewChallenge={generateNewChallenge}
                onCheckAnswer={checkAnswer}
                currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
                streak={streak}
              />

              {/* Current Number Display */}
              {isBinaryMode ? (
                <BinaryNumberDisplay bits={binaryBits} isCorrect={isCorrect} className="py-4" />
              ) : (
                <NumberDisplay
                  number={currentNumber}
                  showExpanded
                  isCorrect={isCorrect}
                  className="py-4"
                />
              )}

              {/* Success Animation Overlay */}
              {showSuccess && (
                <div className="fixed inset-0 pointer-events-none flex items-center justify-center z-50">
                  <div className="text-6xl animate-bounce">&#127881;</div>
                </div>
              )}

              {/* Abacus */}
              {isBinaryMode ? (
                <BinaryAbacus
                  bits={binaryBits}
                  onBitToggle={handleBitToggle}
                  columnStatuses={getBinaryColumnStatuses()}
                />
              ) : (
                <Abacus
                  columnStates={columnStates}
                  onColumnChange={handleColumnChange}
                  columnStatuses={getColumnStatuses()}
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
