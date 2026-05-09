"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { CheckCircle2, XCircle, Sparkles, RotateCcw } from "lucide-react"

interface PracticeModeProps {
  targetNumber: number | null
  isCorrect: boolean | null
  onNewChallenge: () => void
  onCheckAnswer: () => void
  currentNumber: number
  streak: number
}

export function PracticeMode({
  targetNumber,
  isCorrect,
  onNewChallenge,
  onCheckAnswer,
  currentNumber,
  streak,
}: PracticeModeProps) {
  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader className="text-center pb-2">
        <CardTitle className="flex items-center justify-center gap-2 text-xl">
          <Sparkles className="w-5 h-5 text-primary" />
          Practice Mode
          <Sparkles className="w-5 h-5 text-primary" />
        </CardTitle>
        {streak > 0 && (
          <div className="text-sm text-muted-foreground">
            Streak: <span className="font-bold text-primary">{streak}</span> 🔥
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {targetNumber === null ? (
          <div className="text-center py-4">
            <p className="text-muted-foreground mb-4">
              Ready to practice? Click the button below to get a number to represent on the abacus.
            </p>
            <Button onClick={onNewChallenge} size="lg" className="gap-2">
              <Sparkles className="w-4 h-4" />
              Start Challenge
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-2">Represent this number:</p>
              <div className="text-4xl font-bold font-mono text-primary">
                {targetNumber.toLocaleString()}
              </div>
            </div>

            {isCorrect !== null && (
              <div
                className={cn(
                  "flex items-center justify-center gap-2 py-3 px-4 rounded-lg transition-all",
                  isCorrect
                    ? "bg-bead-correct/10 text-bead-correct"
                    : "bg-bead-incorrect/10 text-bead-incorrect"
                )}
              >
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-semibold">Correct! Well done!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5" />
                    <span className="font-semibold">
                      Not quite. You have {currentNumber.toLocaleString()}
                    </span>
                  </>
                )}
              </div>
            )}

            <div className="flex gap-2">
              {isCorrect === null ? (
                <Button onClick={onCheckAnswer} className="flex-1" size="lg">
                  Check Answer
                </Button>
              ) : (
                <Button onClick={onNewChallenge} className="flex-1 gap-2" size="lg">
                  <RotateCcw className="w-4 h-4" />
                  Next Challenge
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
