"use client"

import { useState, useCallback, useEffect } from "react"
import { Abacus } from "@/components/abacus"
import { NumberDisplay } from "@/components/number-display"
import { PracticeMode } from "@/components/practice-mode"
import { InfoPanel } from "@/components/info-panel"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RotateCcw, BookOpen, Target } from "lucide-react"

export default function AbacusLearningSystem() {
  const [beadCounts, setBeadCounts] = useState([0, 0, 0, 0]) // [thousands, hundreds, tens, ones]
  const [mode, setMode] = useState<"explore" | "practice">("explore")
  const [targetNumber, setTargetNumber] = useState<number | null>(null)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [streak, setStreak] = useState(0)
  const [showSuccess, setShowSuccess] = useState(false)

  // Calculate current number from bead counts
  const currentNumber =
    beadCounts[0] * 1000 + beadCounts[1] * 100 + beadCounts[2] * 10 + beadCounts[3]

  // Calculate column statuses for visual feedback
  const getColumnStatuses = useCallback((): ("neutral" | "correct" | "incorrect")[] => {
    if (mode !== "practice" || targetNumber === null || isCorrect === null) {
      return ["neutral", "neutral", "neutral", "neutral"]
    }

    const targetThousands = Math.floor(targetNumber / 1000)
    const targetHundreds = Math.floor((targetNumber % 1000) / 100)
    const targetTens = Math.floor((targetNumber % 100) / 10)
    const targetOnes = targetNumber % 10

    const targets = [targetThousands, targetHundreds, targetTens, targetOnes]
    
    return beadCounts.map((count, index) => {
      if (count === targets[index]) return "correct"
      return "incorrect"
    })
  }, [mode, targetNumber, isCorrect, beadCounts])

  const handleBeadCountChange = (columnIndex: number, count: number) => {
    const newCounts = [...beadCounts]
    newCounts[columnIndex] = count
    setBeadCounts(newCounts)
    setIsCorrect(null) // Reset feedback when user changes beads
  }

  const handleReset = () => {
    setBeadCounts([0, 0, 0, 0])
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
        <header className="text-center space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">
            Abacus Learning System
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Learn place value by interacting with a virtual abacus. Click the beads to see how numbers are built!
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
                  beadCounts={beadCounts}
                  onBeadCountChange={handleBeadCountChange}
                />

                {/* Reset Button */}
                <div className="flex justify-center">
                  <Button variant="outline" onClick={handleReset} className="gap-2">
                    <RotateCcw className="w-4 h-4" />
                    Reset Abacus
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
                  <div className="text-6xl animate-bounce">🎉</div>
                </div>
              )}

              {/* Abacus */}
              <Abacus
                beadCounts={beadCounts}
                onBeadCountChange={handleBeadCountChange}
                columnStatuses={getColumnStatuses()}
              />

              {/* Reset Button */}
              <div className="flex justify-center">
                <Button variant="outline" onClick={handleReset} className="gap-2">
                  <RotateCcw className="w-4 h-4" />
                  Reset Abacus
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}
