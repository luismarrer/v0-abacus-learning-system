"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { 
  BookOpen, 
  CheckCircle, 
  ArrowRight, 
  HelpCircle, 
  RotateCcw, 
  Award,
  ChevronLeft,
  ChevronRight
} from "lucide-react"
import { type SorobanState } from "./abacus"
import { type BinaryState } from "./binary-abacus"
import { numberToBinaryState, numberToSorobanStates } from "@/lib/abacus-math"

export interface TutorialStep {
  instruction: string
  hint: string
  validate: (currentNumber: number, columnStates: SorobanState[], binaryBits: BinaryState) => boolean
  targetFocusIndex?: number
  isBinary?: boolean
  presetNumber?: number
}

export interface Lesson {
  title: string
  description: string
  steps: TutorialStep[]
}

const lessons: Lesson[] = [
  {
    title: "1. The Earth Beads (1 to 4)",
    description: "Learn how to represent numbers from 1 to 4 on the Ones column of the Soroban.",
    steps: [
      {
        instruction: "Ensure the Soroban is cleared. Move 1 Earth bead up in the Ones column to represent 1.",
        hint: "Earth beads are below the divider. Use the Arrow keys to focus the Ones (rightmost) column and press ArrowDown, or click the first earth bead.",
        validate: (num, cols, bits) => num === 1 && cols[3].earth === 1 && !cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false,
        presetNumber: 0
      },
      {
        instruction: "Move 2 more Earth beads up in the Ones column to represent 3.",
        hint: "Since 1 bead was already up, moving 2 more brings the active earth count to 3.",
        validate: (num, cols, bits) => num === 3 && cols[3].earth === 3 && !cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false
      },
      {
        instruction: "Move the last Earth bead up in the Ones column to represent 4.",
        hint: "All 4 earth beads should now be touching the reckoning bar.",
        validate: (num, cols, bits) => num === 4 && cols[3].earth === 4 && !cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false
      }
    ]
  },
  {
    title: "2. The Heaven Bead (Number 5)",
    description: "Understand the value of the single upper bead (Heaven bead) which equals 5.",
    steps: [
      {
        instruction: "Clear the Earth beads and move the Heaven bead down in the Ones column to represent 5.",
        hint: "The heaven bead is above the divider. Set Earth to 0 and Heaven to true, or press ArrowUp when Ones column is focused.",
        validate: (num, cols, bits) => num === 5 && cols[3].earth === 0 && cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false,
        presetNumber: 4
      },
      {
        instruction: "With the Heaven bead down (5), move 2 Earth beads up in the Ones column to represent 7.",
        hint: "5 (cielo) + 2 (tierra) = 7. Click or press ArrowDown twice.",
        validate: (num, cols, bits) => num === 7 && cols[3].earth === 2 && cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false
      },
      {
        instruction: "Move all remaining Earth beads up in the Ones column to represent 9.",
        hint: "The maximum value of a single column is 9 (5 heaven + 4 earth).",
        validate: (num, cols, bits) => num === 9 && cols[3].earth === 4 && cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false
      }
    ]
  },
  {
    title: "3. Multi-digit Numbers",
    description: "Learn how to use multiple columns (Ones, Tens, Hundreds) to represent larger numbers.",
    steps: [
      {
        instruction: "Set 1 Earth bead in the Tens column and clear the Ones column to represent 10.",
        hint: "Focus the Tens column (second from right) and press ArrowDown or key 1, and make sure Ones column is 0.",
        validate: (num, cols, bits) => num === 10 && cols[2].earth === 1 && cols[3].earth === 0 && !cols[2].heaven,
        targetFocusIndex: 2,
        isBinary: false,
        presetNumber: 0
      },
      {
        instruction: "Represent the number 25 on the Soroban.",
        hint: "Set the Tens column to 2 (2 earth beads) and the Ones column to 5 (heaven bead only).",
        validate: (num, cols, bits) => num === 25 && cols[2].earth === 2 && !cols[2].heaven && cols[3].earth === 0 && cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false
      },
      {
        instruction: "Represent the number 108 (1 Hundred, 0 Tens, 8 Ones).",
        hint: "Focus Hundreds column, set to 1. Leave Tens as 0. Set Ones to 8 (5 heaven + 3 earth).",
        validate: (num, cols, bits) => num === 108 && cols[1].earth === 1 && !cols[1].heaven && cols[2].earth === 0 && !cols[2].heaven && cols[3].earth === 3 && cols[3].heaven,
        targetFocusIndex: 3,
        isBinary: false
      }
    ]
  },
  {
    title: "4. Basic Addition",
    description: "Practice physical adding movements directly on the Soroban.",
    steps: [
      {
        instruction: "First, set the starting number to 3 in the Ones column.",
        hint: "Slide 3 earth beads up, or press 3 in the Ones column.",
        validate: (num, cols, bits) => num === 3,
        targetFocusIndex: 3,
        isBinary: false,
        presetNumber: 0
      },
      {
        instruction: "Now add 5 by sliding the Heaven bead down in the Ones column. The total should become 8.",
        hint: "Press ArrowUp or click the heaven bead. Do not change the earth beads.",
        validate: (num, cols, bits) => num === 8 && cols[3].heaven && cols[3].earth === 3,
        targetFocusIndex: 3,
        isBinary: false
      },
      {
        instruction: "Now add 10 by sliding 1 Earth bead up in the Tens column. The total should become 18.",
        hint: "Focus the Tens column (index 2) and add 1.",
        validate: (num, cols, bits) => num === 18 && cols[2].earth === 1 && cols[3].heaven && cols[3].earth === 3,
        targetFocusIndex: 2,
        isBinary: false
      }
    ]
  },
  {
    title: "5. Binary Basics (Base-2)",
    description: "Learn how bits represent powers of 2 (1, 2, 4, 8, 16, 32, 64, 128) and how to combine them.",
    steps: [
      {
        instruction: "Switch to Binary. Toggle the 2⁰ bit (value 1) to represent 1.",
        hint: "The 2⁰ bit is the rightmost bit. Click it or press ArrowRight to focus and Space to toggle.",
        validate: (num, cols, bits) => num === 1 && bits[7],
        targetFocusIndex: 7,
        isBinary: true,
        presetNumber: 0
      },
      {
        instruction: "Turn off 2⁰ and turn on the 2¹ bit (value 2) to represent 2.",
        hint: "The 2¹ bit is second from the right. It contributes exactly +2 to the total.",
        validate: (num, cols, bits) => num === 2 && bits[6] && !bits[7],
        targetFocusIndex: 6,
        isBinary: true
      },
      {
        instruction: "Represent the number 10 in binary by combining powers of 2.",
        hint: "Since 10 = 8 + 2, turn on the bits for 2³ (8) and 2¹ (2), and keep all other bits off.",
        validate: (num, cols, bits) => num === 10 && bits[4] && bits[6] && bits.filter(b => b).length === 2,
        targetFocusIndex: 4,
        isBinary: true
      }
    ]
  }
]

interface TutorialModeProps {
  currentNumber: number
  isBinaryMode: boolean
  columnStates: SorobanState[]
  binaryBits: BinaryState
  onSetColumnStates: (states: SorobanState[]) => void
  onSetBinaryBits: (bits: BinaryState) => void
  onSetBinaryMode: (isBinary: boolean) => void
  onSetFocusedIndex: (index: number | null) => void
}

export function TutorialMode({
  currentNumber,
  isBinaryMode,
  columnStates,
  binaryBits,
  onSetColumnStates,
  onSetBinaryBits,
  onSetBinaryMode,
  onSetFocusedIndex
}: TutorialModeProps) {
  const [activeLessonIdx, setActiveLessonIdx] = useState(0)
  const [activeStepIdx, setActiveStepIdx] = useState(0)
  const [showHint, setShowHint] = useState(false)
  const [isLessonComplete, setIsLessonComplete] = useState(false)

  const currentLesson = lessons[activeLessonIdx]
  const currentStep = currentLesson.steps[activeStepIdx]



  // Set up the current step presets
  const initStep = useCallback((step: TutorialStep) => {
    setShowHint(false)
    setIsLessonComplete(false)

    // Set binary mode
    if (step.isBinary !== undefined && step.isBinary !== isBinaryMode) {
      onSetBinaryMode(step.isBinary)
    }

    // Set preset number if exists
    if (step.presetNumber !== undefined) {
      if (step.isBinary) {
        onSetBinaryBits(numberToBinaryState(step.presetNumber))
      } else {
        onSetColumnStates(numberToSorobanStates(step.presetNumber))
      }
    }

    // Set focus index
    if (step.targetFocusIndex !== undefined) {
      onSetFocusedIndex(step.targetFocusIndex)
    }
  }, [isBinaryMode, onSetBinaryMode, onSetBinaryBits, onSetColumnStates, onSetFocusedIndex])

  // Initial step setup
  useEffect(() => {
    initStep(currentStep)
  }, [activeLessonIdx, activeStepIdx])

  // Validate changes in real-time
  useEffect(() => {
    if (isLessonComplete) return

    const isValid = currentStep.validate(currentNumber, columnStates, binaryBits)
    if (isValid) {
      setIsLessonComplete(true)
    }
  }, [currentNumber, columnStates, binaryBits, currentStep, isLessonComplete])

  const handleNextStep = () => {
    if (activeStepIdx < currentLesson.steps.length - 1) {
      setActiveStepIdx(prev => prev + 1)
    } else {
      // Completed all steps in lesson
      if (activeLessonIdx < lessons.length - 1) {
        setActiveLessonIdx(prev => prev + 1)
        setActiveStepIdx(0)
      } else {
        // Completed all lessons!
        alert("🎉 Congratulations! You have completed all interactive tutorials!")
        setActiveLessonIdx(0)
        setActiveStepIdx(0)
      }
    }
  }

  const handlePrevStep = () => {
    if (activeStepIdx > 0) {
      setActiveStepIdx(prev => prev - 1)
    } else if (activeLessonIdx > 0) {
      setActiveLessonIdx(prev => prev - 1)
      setActiveStepIdx(lessons[activeLessonIdx - 1].steps.length - 1)
    }
  }

  const handleResetStep = () => {
    initStep(currentStep)
  }

  const progressPercent = Math.round(
    ((activeStepIdx + 1) / currentLesson.steps.length) * 100
  )

  return (
    <Card className="w-full max-w-2xl mx-auto border-primary/20 shadow-md">
      <CardHeader className="pb-3 border-b bg-muted/30">
        <div className="flex items-center justify-between">
          <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
            <BookOpen className="w-3.5 h-3.5" />
            Lesson {activeLessonIdx + 1} of {lessons.length}
          </Badge>
          <div className="flex gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={handlePrevStep}
              disabled={activeLessonIdx === 0 && activeStepIdx === 0}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={handleNextStep}
              disabled={!isLessonComplete}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <CardTitle className="text-xl font-bold mt-2">
          {currentLesson.title}
        </CardTitle>
        <p className="text-xs text-muted-foreground mt-1">
          {currentLesson.description}
        </p>
      </CardHeader>
      
      <CardContent className="p-6 space-y-6">
        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Step {activeStepIdx + 1} of {currentLesson.steps.length}</span>
            <span>{progressPercent}% Complete</span>
          </div>
          <Progress value={progressPercent} className="h-2" />
        </div>

        {/* Step Instructions */}
        <div className="p-4 rounded-xl border bg-muted/10 space-y-3 relative overflow-hidden">
          <div className="absolute right-0 top-0 w-24 h-24 bg-primary/5 rounded-full blur-xl z-0" />
          
          <div className="relative z-10 space-y-1.5">
            <div className="text-xs font-semibold text-primary uppercase tracking-wider">Instruction</div>
            <p className="text-base text-foreground font-medium leading-relaxed">
              {currentStep.instruction}
            </p>
          </div>

          {/* Prompt target value helper */}
          {currentStep.presetNumber !== undefined && (
            <div className="text-xs text-muted-foreground italic">
              Note: The abacus was automatically reset for this step.
            </div>
          )}
        </div>

        {/* Validation and Success Notification */}
        {isLessonComplete ? (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 animate-pulse">
            <CheckCircle className="w-6 h-6 shrink-0" />
            <div className="flex-1">
              <span className="font-bold">Excellent!</span> You've represented the correct values. Click "Next" to continue.
            </div>
            <Button size="sm" onClick={handleNextStep} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shrink-0">
              Next Step
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="flex items-start gap-3 p-4 rounded-xl border border-dashed bg-card">
            <HelpCircle className="w-5 h-5 text-muted-foreground mt-0.5" />
            <div className="space-y-2 flex-1">
              <div className="text-sm font-semibold">Stuck? Need a tip?</div>
              {showHint ? (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {currentStep.hint}
                </p>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setShowHint(true)}>
                  Reveal Hint
                </Button>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={handleResetStep} className="gap-1 text-muted-foreground">
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Step
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
