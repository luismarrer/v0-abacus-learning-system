"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  Check,
  Clock,
  Flame,
  Pause,
  Play,
  Plus,
  Minus,
  RotateCcw,
  SkipForward,
  Target,
  Trophy,
  X,
  Zap,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAudioSynth } from "@/hooks/use-audio-synth"
import {
  describeTechnique,
  generateOperationChallenge,
  isOperationChallengeComplete,
  PRACTICE_TECHNIQUE_FOCUSES,
  type OperationChallenge,
  type PracticeOperation,
  type TechniqueFocus,
} from "@/lib/soroban-challenges"
import { getTechniqueProgress, type SorobanMove } from "@/lib/soroban-operations"
import { cn } from "@/lib/utils"

export type ChallengeType = "represent" | PracticeOperation
type Difficulty = "foundations" | "place-value" | "fluency"
type Feedback = "correct" | "incorrect" | null
const NO_ACTIVE_SOROBAN_ACTIONS: ReadonlySet<number> = new Set()

interface TrainingStats {
  totalAttempts: number
  correctAnswers: number
  currentStreak: number
  bestStreak: number
  bestTime: number | null
  averageTime: number | null
  times: number[]
}

interface TrainingModeProps {
  activeSorobanActionIds?: ReadonlySet<number>
  currentNumber: number
  isBinaryMode: boolean
  maxNumber: number
  sorobanMoves: readonly SorobanMove[]
  onInteractionLockChange?: (locked: boolean) => void
  onNewChallenge: (target: number, startingNumber?: number) => void
  onRequestInstrumentFocus?: () => void
  onReset: () => void
  onSessionEnd?: (session: {
    mode: string
    correctCount: number
    totalCount: number
    averageTimeMs: number
    bestTimeMs: number
  }) => void
}

const initialStats: TrainingStats = {
  totalAttempts: 0,
  correctAnswers: 0,
  currentStreak: 0,
  bestStreak: 0,
  bestTime: null,
  averageTime: null,
  times: [],
}

const difficultyLabels: Record<Difficulty, string> = {
  foundations: "Foundations",
  "place-value": "Place value",
  fluency: "Fluency",
}

const techniqueLabels: Record<TechniqueFocus, string> = {
  direct: "Direct moves",
  "five-complement": "Friends of five",
  "ten-complement": "Friends of ten",
  "combined-complement": "Combined complements",
  mixed: "Mixed fluency",
}

const techniqueDisplayLabels: Record<OperationChallenge["technique"], string> = {
  direct: "Direct moves",
  "five-complement": "Friends of five",
  "ten-complement": "Friends of ten",
  "combined-complement": "Combined complements",
}

function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const centiseconds = Math.floor((ms % 1000) / 10)
  return `${seconds}.${centiseconds.toString().padStart(2, "0")}s`
}

function randomInteger(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function requiresPlaceValue(focus: TechniqueFocus) {
  return focus === "ten-complement"
    || focus === "combined-complement"
    || focus === "mixed"
}

export function TrainingMode({
  activeSorobanActionIds = NO_ACTIVE_SOROBAN_ACTIONS,
  currentNumber,
  isBinaryMode,
  maxNumber,
  sorobanMoves,
  onInteractionLockChange,
  onNewChallenge,
  onRequestInstrumentFocus,
  onReset,
  onSessionEnd,
}: TrainingModeProps) {
  const [isActive, setIsActive] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [targetNumber, setTargetNumber] = useState<number | null>(null)
  const [startingNumber, setStartingNumber] = useState<number | null>(null)
  const [operationChallenge, setOperationChallenge] = useState<OperationChallenge | null>(null)
  const [challengeType, setChallengeType] = useState<ChallengeType>("represent")
  const [difficulty, setDifficulty] = useState<Difficulty>("foundations")
  const [techniqueFocus, setTechniqueFocus] = useState<TechniqueFocus>("direct")
  const [elapsedTime, setElapsedTime] = useState(0)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [stats, setStats] = useState<TrainingStats>(initialStats)
  const { playErrorSound, playSuccessSound } = useAudioSynth()

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const instrumentFocusFrameRef = useRef<number | null>(null)
  const startTimeRef = useRef<number | null>(null)
  const answerLockedRef = useRef(false)
  const challengeHeadingRef = useRef<HTMLHeadingElement>(null)
  const focusChallengeRef = useRef(false)
  const sessionSavedRef = useRef(false)
  const reportedInteractionLockRef = useRef(false)
  const sessionSnapshotRef = useRef({
    active: isActive,
    challengeType,
    stats,
  })

  const reportInteractionLock = useCallback((locked: boolean) => {
    if (reportedInteractionLockRef.current === locked) return
    reportedInteractionLockRef.current = locked
    onInteractionLockChange?.(locked)
  }, [onInteractionLockChange])

  const difficultyMax = Math.min(maxNumber, isBinaryMode
    ? difficulty === "foundations" ? 15 : difficulty === "place-value" ? 63 : 255
    : difficulty === "foundations" ? 9 : difficulty === "place-value" ? 999 : 9999)

  const expectedResult = challengeType === "represent"
    ? targetNumber
    : operationChallenge?.result ?? null
  const movementProgress = getTechniqueProgress(
    sorobanMoves,
    operationChallenge?.requirements ?? [],
    {
      activeActionIds: activeSorobanActionIds,
      exact: operationChallenge !== null,
    },
  )
  const hasCompleteAnswer = operationChallenge
    ? isOperationChallengeComplete(currentNumber, operationChallenge, sorobanMoves)
    : expectedResult !== null && currentNumber === expectedResult
  const challengeAnnouncement = challengeType !== "represent" && startingNumber !== null
    ? `New challenge: start at ${startingNumber.toLocaleString()}. ${challengeType === "addition" ? "Add" : "Subtract"} ${targetNumber?.toLocaleString() ?? ""}.`
    : `New challenge: represent ${targetNumber?.toLocaleString() ?? ""}.`
  const unmetRequirements = movementProgress.unmatchedRequirementIndexes.flatMap((index) => {
    const movement = operationChallenge?.requirements[index]
    return movement ? [movement] : []
  })
  const requiresPinch = unmetRequirements.some(
    (requirement) => requirement.simultaneousGroup !== undefined,
  )
  const requiresFingerOrder = unmetRequirements.some(
    (requirement) => requirement.orderedGroup !== undefined,
  )

  const saveSession = useCallback((snapshot: typeof sessionSnapshotRef.current) => {
    if (!onSessionEnd || sessionSavedRef.current || snapshot.stats.totalAttempts === 0) return
    sessionSavedRef.current = true
    onSessionEnd({
      mode: isBinaryMode
        ? "Binary"
        : snapshot.challengeType === "represent"
          ? "Soroban (Represent)"
          : snapshot.challengeType === "addition"
            ? "Soroban (Addition)"
            : "Soroban (Subtraction)",
      correctCount: snapshot.stats.correctAnswers,
      totalCount: snapshot.stats.totalAttempts,
      averageTimeMs: snapshot.stats.averageTime ?? 0,
      bestTimeMs: snapshot.stats.bestTime ?? 0,
    })
  }, [isBinaryMode, onSessionEnd])

  const generateChallenge = useCallback(() => {
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current)
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current)

    const shouldRestoreInstrumentFocus = answerLockedRef.current
    answerLockedRef.current = false
    reportInteractionLock(false)
    setFeedback(null)
    setElapsedTime(0)
    startTimeRef.current = Date.now()

    if (challengeType !== "represent" && !isBinaryMode) {
      const challenge = generateOperationChallenge(
        challengeType,
        techniqueFocus,
        difficultyMax,
      )
      setStartingNumber(challenge.start)
      setTargetNumber(challenge.operand)
      setOperationChallenge(challenge)
      onNewChallenge(challenge.result, challenge.start)
      if (shouldRestoreInstrumentFocus && onRequestInstrumentFocus) {
        instrumentFocusFrameRef.current = requestAnimationFrame(() => {
          instrumentFocusFrameRef.current = null
          onRequestInstrumentFocus()
        })
      }
      return
    }

    const target = randomInteger(1, difficultyMax)
    setStartingNumber(null)
    setTargetNumber(target)
    setOperationChallenge(null)
    onNewChallenge(target)
    if (shouldRestoreInstrumentFocus && onRequestInstrumentFocus) {
      instrumentFocusFrameRef.current = requestAnimationFrame(() => {
        instrumentFocusFrameRef.current = null
        onRequestInstrumentFocus()
      })
    }
  }, [
    challengeType,
    difficultyMax,
    isBinaryMode,
    onNewChallenge,
    onRequestInstrumentFocus,
    reportInteractionLock,
    techniqueFocus,
  ])

  const handleCorrectAnswer = useCallback(() => {
    if (answerLockedRef.current) return
    answerLockedRef.current = true
    reportInteractionLock(true)

    const completionTime = startTimeRef.current === null
      ? elapsedTime
      : Date.now() - startTimeRef.current

    setFeedback("correct")
    playSuccessSound()
    setStats((previous) => {
      const times = [...previous.times, completionTime]
      const currentStreak = previous.currentStreak + 1
      return {
        totalAttempts: previous.totalAttempts + 1,
        correctAnswers: previous.correctAnswers + 1,
        currentStreak,
        bestStreak: Math.max(previous.bestStreak, currentStreak),
        bestTime: previous.bestTime === null ? completionTime : Math.min(previous.bestTime, completionTime),
        averageTime: times.reduce((sum, time) => sum + time, 0) / times.length,
        times,
      }
    })

    advanceTimeoutRef.current = setTimeout(generateChallenge, 700)
  }, [elapsedTime, generateChallenge, playSuccessSound, reportInteractionLock])

  const handleIncorrectAnswer = useCallback(() => {
    if (answerLockedRef.current) return
    setFeedback("incorrect")
    playErrorSound()
    setStats((previous) => ({
      ...previous,
      totalAttempts: previous.totalAttempts + 1,
      currentStreak: 0,
    }))
    feedbackTimeoutRef.current = setTimeout(() => setFeedback(null), 850)
  }, [playErrorSound])

  const handleCheckAnswer = () => {
    if (expectedResult === null || isPaused || feedback !== null) return
    if (hasCompleteAnswer) handleCorrectAnswer()
    else handleIncorrectAnswer()
  }

  const handleSkip = () => {
    if (isPaused || feedback === "correct") return
    setStats((previous) => ({
      ...previous,
      totalAttempts: previous.totalAttempts + 1,
      currentStreak: 0,
    }))
    generateChallenge()
  }

  const retryChallenge = useCallback(() => {
    if (targetNumber === null || isPaused || feedback === "correct") return
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current)
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current)

    answerLockedRef.current = false
    setFeedback(null)
    setElapsedTime(0)
    startTimeRef.current = Date.now()

    if (operationChallenge) {
      onNewChallenge(operationChallenge.result, operationChallenge.start)
      return
    }
    onNewChallenge(targetNumber)
  }, [feedback, isPaused, onNewChallenge, operationChallenge, targetNumber])

  const startTraining = () => {
    focusChallengeRef.current = true
    sessionSavedRef.current = false
    setStats(initialStats)
    setIsActive(true)
    setIsPaused(false)
    generateChallenge()
  }

  const togglePause = () => {
    const nextPaused = !isPaused
    if (!nextPaused) startTimeRef.current = Date.now() - elapsedTime
    reportInteractionLock(nextPaused)
    setIsPaused(nextPaused)
  }

  const resetTraining = () => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current)
      advanceTimeoutRef.current = null
    }
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current)
      feedbackTimeoutRef.current = null
    }
    saveSession(sessionSnapshotRef.current)
    setIsActive(false)
    setIsPaused(false)
    setTargetNumber(null)
    setStartingNumber(null)
    setOperationChallenge(null)
    setElapsedTime(0)
    setFeedback(null)
    setStats(initialStats)
    reportInteractionLock(false)
    onReset()
  }

  useEffect(() => {
    sessionSnapshotRef.current = { active: isActive, challengeType, stats }
  }, [challengeType, isActive, stats])

  useEffect(() => {
    if (!isActive || targetNumber === null || !focusChallengeRef.current) return
    const frame = requestAnimationFrame(() => {
      challengeHeadingRef.current?.focus()
      focusChallengeRef.current = false
    })
    return () => cancelAnimationFrame(frame)
  }, [isActive, targetNumber])

  useEffect(() => {
    if (!isActive || isPaused || targetNumber === null || feedback === "correct") return
    timerRef.current = setInterval(() => {
      if (startTimeRef.current !== null) setElapsedTime(Date.now() - startTimeRef.current)
    }, 50)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [feedback, isActive, isPaused, targetNumber])

  useLayoutEffect(() => {
    if (!isActive || isPaused || feedback || !hasCompleteAnswer) return
    handleCorrectAnswer()
  }, [feedback, handleCorrectAnswer, hasCompleteAnswer, isActive, isPaused])

  useEffect(() => {
    if (!isActive) return
    const handleRetryShortcut = (event: KeyboardEvent) => {
      const target = event.target
      if (
        event.key.toLowerCase() !== "r"
        || event.repeat
        || !(target instanceof HTMLElement)
        || !target.closest("[data-abacus-keyboard-surface]")
      ) {
        return
      }
      if (isPaused || feedback === "correct") return
      event.preventDefault()
      retryChallenge()
    }
    window.addEventListener("keydown", handleRetryShortcut)
    return () => window.removeEventListener("keydown", handleRetryShortcut)
  }, [feedback, isActive, isPaused, retryChallenge])

  useEffect(() => {
    if (!isActive) return
    const pauseWhenHidden = () => {
      if (document.visibilityState !== "hidden") return
      reportInteractionLock(true)
      setIsPaused(true)
    }
    document.addEventListener("visibilitychange", pauseWhenHidden)
    return () => document.removeEventListener("visibilitychange", pauseWhenHidden)
  }, [isActive, reportInteractionLock])

  useLayoutEffect(() => {
    const locked = isActive && (isPaused || feedback === "correct")
    reportInteractionLock(locked)
  }, [feedback, isActive, isPaused, reportInteractionLock])

  useEffect(() => () => {
    if (reportedInteractionLockRef.current) onInteractionLockChange?.(false)
  }, [onInteractionLockChange])

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current)
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current)
    if (instrumentFocusFrameRef.current) cancelAnimationFrame(instrumentFocusFrameRef.current)
    saveSession(sessionSnapshotRef.current)
  }, [saveSession])

  if (!isActive) {
    return (
      <Card className="training-panel w-full max-w-2xl mx-auto">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="text-center space-y-1.5">
            <div className="flex items-center justify-center gap-2 text-xl font-bold">
              <Zap className="w-5 h-5 text-primary" />
              Focus practice
            </div>
            <p className="text-sm text-muted-foreground">
              Build accuracy first. Speed follows.
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Practice type
            </legend>
            <div className="training-segments">
              <button
                type="button"
                aria-pressed={challengeType === "represent"}
                onClick={() => setChallengeType("represent")}
              >
                <Target />
                Represent
              </button>
              {!isBinaryMode && (
                <>
                  <button
                    type="button"
                    aria-pressed={challengeType === "addition"}
                    onClick={() => {
                      setChallengeType("addition")
                      if (difficulty === "foundations" && requiresPlaceValue(techniqueFocus)) {
                        setDifficulty("place-value")
                      }
                    }}
                  >
                    <Plus />
                    Addition
                  </button>
                  <button
                    type="button"
                    aria-pressed={challengeType === "subtraction"}
                    onClick={() => {
                      setChallengeType("subtraction")
                      if (difficulty === "foundations" && requiresPlaceValue(techniqueFocus)) {
                        setDifficulty("place-value")
                      }
                    }}
                  >
                    <Minus />
                    Subtraction
                  </button>
                </>
              )}
            </div>
          </fieldset>

          {!isBinaryMode && challengeType !== "represent" && (
            <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Technique
              <select
                className="training-select"
                value={techniqueFocus}
                onChange={(event) => {
                  const nextFocus = event.target.value as TechniqueFocus
                  setTechniqueFocus(nextFocus)
                  if (difficulty === "foundations" && requiresPlaceValue(nextFocus)) {
                    setDifficulty("place-value")
                  }
                }}
              >
                {PRACTICE_TECHNIQUE_FOCUSES.map((value) => (
                  <option value={value} key={value}>
                    {techniqueLabels[value]}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Number range
            <select
              className="training-select"
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value as Difficulty)}
            >
              {(Object.keys(difficultyLabels) as Difficulty[]).map((value) => (
                <option
                  value={value}
                  key={value}
                  disabled={!isBinaryMode
                    && challengeType !== "represent"
                    && value === "foundations"
                    && requiresPlaceValue(techniqueFocus)}
                >
                  {difficultyLabels[value]} · 0–{Math.min(maxNumber, isBinaryMode
                    ? value === "foundations" ? 15 : value === "place-value" ? 63 : 255
                    : value === "foundations" ? 9 : value === "place-value" ? 999 : 9999).toLocaleString()}
                </option>
              ))}
            </select>
          </label>

          <Button onClick={startTraining} size="lg" className="w-full min-h-11 gap-2">
            <Play />
            Start practice
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="training-panel w-full max-w-2xl mx-auto space-y-3">
      <div className="training-metrics grid grid-cols-3 gap-2">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Flame className={cn("w-4 h-4", stats.currentStreak >= 5 ? "text-orange-500" : "text-muted-foreground")} />
            <div>
              <div className="text-[0.68rem] text-muted-foreground">Streak</div>
              <div className="font-bold leading-tight">{stats.currentStreak}</div>
            </div>
          </div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <div>
              <div className="text-[0.68rem] text-muted-foreground">Best time</div>
              <div className="font-bold leading-tight">{stats.bestTime === null ? "—" : formatTime(stats.bestTime)}</div>
            </div>
          </div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            <div>
              <div className="text-[0.68rem] text-muted-foreground">Now</div>
              <div className="font-mono font-bold leading-tight tabular-nums">{formatTime(elapsedTime)}</div>
            </div>
          </div>
        </Card>
      </div>

      <Card className={cn(
        "transition-colors",
        feedback === "correct" && "ring-2 ring-soroban-correct bg-soroban-correct/5",
        feedback === "incorrect" && "ring-2 ring-soroban-incorrect bg-soroban-incorrect/5",
      )}>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="training-challenge-meta flex items-center justify-between gap-2">
            <Badge variant="secondary">
              {operationChallenge
                ? techniqueDisplayLabels[operationChallenge.technique]
                : difficultyLabels[difficulty]}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {operationChallenge
                ? `${stats.correctAnswers}/${stats.totalAttempts} · Moves ${movementProgress.matchedCount}/${movementProgress.totalCount}`
                : `${stats.correctAnswers}/${stats.totalAttempts} correct`}
            </span>
          </div>

          <div
            className="text-center min-h-28 grid place-items-center"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {challengeType !== "represent" && startingNumber !== null ? (
              <h2
                ref={challengeHeadingRef}
                tabIndex={-1}
                aria-label={challengeAnnouncement}
                className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span className="block text-xs uppercase tracking-wider text-muted-foreground">Start at</span>
                <span className="block font-mono text-2xl font-bold text-muted-foreground">{startingNumber.toLocaleString()}</span>
                <span className="flex items-center justify-center gap-2 text-primary">
                  {challengeType === "addition" ? <Plus /> : <Minus />}
                  <span className="font-mono text-4xl font-bold">{targetNumber?.toLocaleString()}</span>
                </span>
              </h2>
            ) : (
              <h2
                ref={challengeHeadingRef}
                tabIndex={-1}
                aria-label={challengeAnnouncement}
                className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span className="block text-xs uppercase tracking-wider text-muted-foreground">Represent</span>
                <span className="block font-mono text-5xl font-bold text-primary">{targetNumber?.toLocaleString()}</span>
              </h2>
            )}
          </div>

          <div className="min-h-7 text-center" role="status" aria-live="polite">
            {isPaused && <span className="font-semibold text-muted-foreground">Paused · the abacus is locked</span>}
            {!isPaused && feedback === "correct" && (
              <span className="inline-flex items-center gap-2 font-semibold text-soroban-correct">
                <Check /> Correct · next challenge
              </span>
            )}
            {!isPaused && feedback === "incorrect" && (
              <span className="inline-flex items-center gap-2 font-semibold text-soroban-incorrect">
                <X /> {operationChallenge
                  ? movementProgress.unexpectedMoveIndexes.length > 0
                    ? "Extra movement detected · press Retry and use only the taught exchange"
                    : currentNumber === expectedResult && !movementProgress.isComplete
                    ? requiresPinch
                      ? "Pinch both decks together · keyboard: hold P and press Down for 7–9"
                      : requiresFingerOrder
                        ? "Use the taught finger order on each rod"
                        : "Use the physical exchange, not the final digit shortcut"
                    : `Try ${describeTechnique(operationChallenge)}`
                  : "Keep going · check each place"}
              </span>
            )}
          </div>

          <div className="training-controls">
            <Button onClick={handleCheckAnswer} disabled={isPaused || feedback !== null} className="min-h-11">
              <Check />
              Check
            </Button>
            <Button variant="outline" onClick={togglePause} className="min-h-11">
              {isPaused ? <Play /> : <Pause />}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            <Button
              variant="outline"
              onClick={retryChallenge}
              disabled={isPaused || feedback === "correct"}
              className="min-h-11"
              aria-keyshortcuts="R"
            >
              <RotateCcw />
              Retry
            </Button>
            <Button variant="outline" onClick={handleSkip} disabled={isPaused || feedback === "correct"} className="min-h-11">
              <SkipForward />
              Skip
            </Button>
            <Button variant="ghost" onClick={resetTraining} className="min-h-11 text-muted-foreground">
              End
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
