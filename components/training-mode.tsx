"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Zap, 
  Clock, 
  Trophy, 
  Target,
  TrendingUp,
  Plus,
  Flame
} from "lucide-react"
import { useAudioSynth } from "@/hooks/use-audio-synth"

export type ChallengeType = "represent" | "addition"

interface TrainingStats {
  totalChallenges: number
  correctAnswers: number
  currentStreak: number
  bestStreak: number
  bestTime: number | null
  averageTime: number | null
  times: number[]
}

interface TrainingModeProps {
  currentNumber: number
  isBinaryMode: boolean
  maxNumber: number
  onNewChallenge: (target: number, startingNumber?: number) => void
  onReset: () => void
  onSessionEnd?: (session: {
    mode: string
    correctCount: number
    totalCount: number
    averageTimeMs: number
    bestTimeMs: number
  }) => void
}

export function TrainingMode({
  currentNumber,
  isBinaryMode,
  maxNumber,
  onNewChallenge,
  onReset,
  onSessionEnd,
}: TrainingModeProps) {
  const [isActive, setIsActive] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const { playSuccessSound } = useAudioSynth()
  const [targetNumber, setTargetNumber] = useState<number | null>(null)
  const [startingNumber, setStartingNumber] = useState<number | null>(null)
  const [challengeType, setChallengeType] = useState<ChallengeType>("represent")
  const [isAdditionMode, setIsAdditionMode] = useState(false)
  const [elapsedTime, setElapsedTime] = useState(0)
  const [showFeedback, setShowFeedback] = useState<"correct" | "incorrect" | null>(null)
  const [stats, setStats] = useState<TrainingStats>({
    totalChallenges: 0,
    correctAnswers: 0,
    currentStreak: 0,
    bestStreak: 0,
    bestTime: null,
    averageTime: null,
    times: [],
  })
  
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const startTimeRef = useRef<number | null>(null)

  // Timer logic
  useEffect(() => {
    if (isActive && !isPaused && targetNumber !== null) {
      startTimeRef.current = Date.now() - elapsedTime
      timerRef.current = setInterval(() => {
        if (startTimeRef.current) {
          setElapsedTime(Date.now() - startTimeRef.current)
        }
      }, 10)
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
    
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [isActive, isPaused, targetNumber])

  // Check answer automatically when currentNumber matches target
  useEffect(() => {
    if (!isActive || isPaused || targetNumber === null || showFeedback) return

    const expectedResult = challengeType === "addition" && startingNumber !== null
      ? startingNumber + targetNumber
      : targetNumber

    if (currentNumber === expectedResult) {
      handleCorrectAnswer()
    }
  }, [currentNumber, targetNumber, isActive, isPaused, showFeedback, challengeType, startingNumber])

  const generateChallenge = useCallback(() => {
    setShowFeedback(null)
    setElapsedTime(0)
    startTimeRef.current = Date.now()

    if (isAdditionMode && !isBinaryMode) {
      // Addition mode: start with a number, add another
      const start = Math.floor(Math.random() * Math.floor(maxNumber / 2)) + 1
      const addend = Math.floor(Math.random() * Math.min(maxNumber - start, Math.floor(maxNumber / 3))) + 1
      setStartingNumber(start)
      setTargetNumber(addend)
      setChallengeType("addition")
      onNewChallenge(start + addend, start)
    } else {
      // Regular represent mode
      const newTarget = Math.floor(Math.random() * maxNumber) + 1
      setStartingNumber(null)
      setTargetNumber(newTarget)
      setChallengeType("represent")
      onNewChallenge(newTarget)
    }
  }, [isAdditionMode, isBinaryMode, maxNumber, onNewChallenge])

  const handleCorrectAnswer = useCallback(() => {
    const completionTime = elapsedTime

    setShowFeedback("correct")
    playSuccessSound()
    setStats(prev => {
      const newTimes = [...prev.times, completionTime]
      const newStreak = prev.currentStreak + 1
      return {
        totalChallenges: prev.totalChallenges + 1,
        correctAnswers: prev.correctAnswers + 1,
        currentStreak: newStreak,
        bestStreak: Math.max(prev.bestStreak, newStreak),
        bestTime: prev.bestTime === null ? completionTime : Math.min(prev.bestTime, completionTime),
        averageTime: newTimes.reduce((a, b) => a + b, 0) / newTimes.length,
        times: newTimes,
      }
    })

    // Auto-advance to next challenge after brief feedback
    setTimeout(() => {
      setShowFeedback(null)
      generateChallenge()
    }, 800)
  }, [elapsedTime, generateChallenge, playSuccessSound])

  const startTraining = () => {
    setIsActive(true)
    setIsPaused(false)
    generateChallenge()
  }

  const pauseTraining = () => {
    setIsPaused(!isPaused)
  }

  const resetTraining = () => {
    if (stats.totalChallenges > 0 && onSessionEnd) {
      onSessionEnd({
        mode: isBinaryMode 
          ? "Binary" 
          : isAdditionMode 
            ? "Soroban (Addition)" 
            : "Soroban (Represent)",
        correctCount: stats.correctAnswers,
        totalCount: stats.totalChallenges,
        averageTimeMs: stats.averageTime || 0,
        bestTimeMs: stats.bestTime || 0,
      })
    }
    setIsActive(false)
    setIsPaused(false)
    setTargetNumber(null)
    setStartingNumber(null)
    setElapsedTime(0)
    setShowFeedback(null)
    setStats({
      totalChallenges: 0,
      correctAnswers: 0,
      currentStreak: 0,
      bestStreak: 0,
      bestTime: null,
      averageTime: null,
      times: [],
    })
    onReset()
  }

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const centiseconds = Math.floor((ms % 1000) / 10)
    return `${seconds}.${centiseconds.toString().padStart(2, "0")}s`
  }

  // Not started state
  if (!isActive) {
    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardContent className="p-6 space-y-6">
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-2 text-2xl font-bold">
              <Zap className="w-6 h-6 text-primary" />
              Training Mode
            </div>
            <p className="text-muted-foreground">
              Test your speed and accuracy with timed challenges
            </p>
          </div>

          {/* Options */}
          {!isBinaryMode && (
            <div className="flex items-center justify-center gap-3 p-4 rounded-lg bg-muted/50">
              <Label htmlFor="addition-mode" className="text-sm font-medium cursor-pointer">
                Represent Numbers
              </Label>
              <Switch
                id="addition-mode"
                checked={isAdditionMode}
                onCheckedChange={setIsAdditionMode}
              />
              <Label htmlFor="addition-mode" className="text-sm font-medium flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" />
                Addition Mode
              </Label>
            </div>
          )}

          <div className="flex justify-center">
            <Button onClick={startTraining} size="lg" className="gap-2 px-8">
              <Play className="w-5 h-5" />
              Start Training
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Active training state
  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Flame className={cn(
              "w-5 h-5",
              stats.currentStreak >= 5 ? "text-orange-500" : "text-muted-foreground"
            )} />
            <div>
              <div className="text-xs text-muted-foreground">Streak</div>
              <div className="font-bold text-lg">{stats.currentStreak}</div>
            </div>
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <div>
              <div className="text-xs text-muted-foreground">Best</div>
              <div className="font-bold text-lg">{stats.bestStreak}</div>
            </div>
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            <div>
              <div className="text-xs text-muted-foreground">Best Time</div>
              <div className="font-bold text-lg">
                {stats.bestTime !== null ? formatTime(stats.bestTime) : "--"}
              </div>
            </div>
          </div>
        </Card>
        
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-muted-foreground" />
            <div>
              <div className="text-xs text-muted-foreground">Average</div>
              <div className="font-bold text-lg">
                {stats.averageTime !== null ? formatTime(stats.averageTime) : "--"}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Challenge Card */}
      <Card className={cn(
        "transition-all duration-300",
        showFeedback === "correct" && "ring-2 ring-soroban-correct bg-soroban-correct/5"
      )}>
        <CardContent className="p-6 space-y-4">
          {/* Timer */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {challengeType === "addition" && (
                <Badge variant="secondary" className="gap-1">
                  <Plus className="w-3 h-3" />
                  Addition
                </Badge>
              )}
            </div>
            <div className={cn(
              "font-mono text-2xl font-bold tabular-nums",
              isPaused && "text-muted-foreground"
            )}>
              {formatTime(elapsedTime)}
            </div>
          </div>

          {/* Challenge Display */}
          <div className="text-center py-4">
            {challengeType === "addition" && startingNumber !== null ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Starting from</p>
                <div className="text-3xl font-bold text-muted-foreground font-mono">
                  {startingNumber.toLocaleString()}
                </div>
                <div className="flex items-center justify-center gap-3 text-primary">
                  <Plus className="w-6 h-6" />
                  <span className="text-4xl font-bold font-mono">
                    {targetNumber?.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Result: {((startingNumber ?? 0) + (targetNumber ?? 0)).toLocaleString()}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Represent this number</p>
                <div className="text-5xl font-bold text-primary font-mono">
                  {targetNumber?.toLocaleString()}
                </div>
              </div>
            )}
          </div>

          {/* Feedback */}
          {showFeedback === "correct" && (
            <div className="flex items-center justify-center gap-2 py-2 text-soroban-correct font-semibold animate-pulse">
              <Target className="w-5 h-5" />
              Correct! Next challenge...
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={pauseTraining}
              className="gap-2"
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={generateChallenge}
              className="gap-2"
              disabled={showFeedback !== null}
            >
              <RotateCcw className="w-4 h-4" />
              Skip
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={resetTraining}
              className="gap-2 text-muted-foreground"
            >
              End Session
            </Button>
          </div>

          {/* Session Stats */}
          <div className="flex items-center justify-center gap-4 pt-2 text-sm text-muted-foreground border-t">
            <span>Challenges: {stats.totalChallenges}</span>
            <span>Accuracy: {stats.totalChallenges > 0 
              ? Math.round((stats.correctAnswers / stats.totalChallenges) * 100) 
              : 0}%</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
