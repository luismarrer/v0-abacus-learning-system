"use client"

import { useCallback, useEffect, useState } from "react"
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Hand,
  HelpCircle,
  RotateCcw,
  Trophy,
} from "lucide-react"
import { type SorobanState } from "@/components/abacus"
import { type BinaryState } from "@/components/binary-abacus"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  numberToBinaryState,
  numberToSorobanStates,
  SOROBAN_COLUMN_COUNT,
} from "@/lib/abacus-math"
import {
  getTechniqueProgress,
  type SorobanMove,
  type SorobanMoveRequirement,
  type SorobanTechnique,
} from "@/lib/soroban-operations"

const ONES = SOROBAN_COLUMN_COUNT - 1
const TENS = SOROBAN_COLUMN_COUNT - 2
const HUNDREDS = SOROBAN_COLUMN_COUNT - 3
const NO_ACTIVE_SOROBAN_ACTIONS: ReadonlySet<number> = new Set()

interface TutorialTechnique {
  name: string
  formula: string
  explanation: string
  requirements: readonly SorobanMoveRequirement[]
}

export interface TutorialStep {
  id: string
  instruction: string
  hint: string
  targetNumber: number
  validate: (
    currentNumber: number,
    columnStates: SorobanState[],
    binaryBits: BinaryState,
  ) => boolean
  targetFocusIndex: number
  isBinary: boolean
  presetNumber: number
  technique?: TutorialTechnique
}

export interface Lesson {
  id: string
  title: string
  description: string
  focusTechnique?: SorobanTechnique
  steps: readonly TutorialStep[]
}

function requirement(
  columnIndex: number,
  deck: SorobanMoveRequirement["deck"],
  direction: SorobanMoveRequirement["direction"],
  beadCount: number,
  constraints: Pick<
    SorobanMoveRequirement,
    "actionOrder" | "orderedGroup" | "simultaneousGroup"
  > = {},
): SorobanMoveRequirement {
  return { columnIndex, deck, direction, beadCount, ...constraints }
}

function targetStep(
  id: string,
  presetNumber: number,
  targetNumber: number,
  instruction: string,
  hint: string,
  targetFocusIndex = ONES,
  technique?: TutorialTechnique,
): TutorialStep {
  return {
    id,
    instruction,
    hint,
    targetNumber,
    validate: (number) => number === targetNumber,
    targetFocusIndex,
    isBinary: false,
    presetNumber,
    technique,
  }
}

export const tutorialLessons: readonly Lesson[] = [
  {
    id: "earth-beads",
    title: "Earth beads · 1 to 4",
    description: "Build the thumb movement that makes the lower beads count.",
    steps: [
      targetStep(
        "earth-one",
        0,
        1,
        "Raise one earth bead to the reckoning bar.",
        "On a physical soroban, the right thumb pushes an earth bead upward.",
        ONES,
        {
          name: "Direct movement",
          formula: "0 + 1 = 1",
          explanation: "The thumb brings one available earth bead directly to the bar.",
          requirements: [requirement(ONES, "earth", "toward", 1)],
        },
      ),
      targetStep(
        "earth-three",
        1,
        3,
        "Raise two more earth beads in one smooth movement.",
        "You can slide the third bead toward the bar to bring the pair with it.",
        ONES,
        {
          name: "Grouped earth movement",
          formula: "1 + 2 = 3",
          explanation: "The thumb raises both connected earth beads in one movement.",
          requirements: [requirement(ONES, "earth", "toward", 2)],
        },
      ),
      targetStep(
        "earth-four",
        3,
        4,
        "Raise the last earth bead. The ones rod now reads 4.",
        "Only beads touching the center bar contribute to the value.",
        ONES,
        {
          name: "Direct movement",
          formula: "3 + 1 = 4",
          explanation: "The last available earth bead moves directly to the bar.",
          requirements: [requirement(ONES, "earth", "toward", 1)],
        },
      ),
    ],
  },
  {
    id: "heaven-bead",
    title: "Heaven bead · 5 to 9",
    description: "Use the upper bead for five and learn the authentic two-finger pinch.",
    steps: [
      targetStep(
        "heaven-five",
        0,
        5,
        "Bring the heaven bead down to the reckoning bar to make 5.",
        "The index finger operates the heaven bead. It is worth five in its rod.",
        ONES,
        {
          name: "Direct placement",
          formula: "5 = 5 + 0",
          explanation: "The heaven bead moves toward the bar in one deliberate index-finger action.",
          requirements: [requirement(ONES, "heaven", "toward", 1)],
        },
      ),
      targetStep(
        "heaven-six-pinch",
        0,
        6,
        "Set 6 with a pinch: bring the heaven bead down as you raise one earth bead.",
        "Use two fingers together: the index finger moves five down while the thumb moves one up.",
        ONES,
        {
          name: "Two-finger placement",
          formula: "6 = 5 + 1",
          explanation: "The opposing movements meet at the reckoning bar in one coordinated pinch.",
          requirements: [
            requirement(ONES, "heaven", "toward", 1, {
              simultaneousGroup: "heaven-six-pinch",
            }),
            requirement(ONES, "earth", "toward", 1, {
              simultaneousGroup: "heaven-six-pinch",
            }),
          ],
        },
      ),
      targetStep(
        "heaven-nine-pinch",
        0,
        9,
        "Set 9 in one pinch: bring five down as you raise all four earth beads.",
        "Touch: pinch the fourth earth bead with the heaven bead. Keyboard: hold P and press Down three more times.",
        ONES,
        {
          name: "Two-finger placement",
          formula: "9 = 5 + 4",
          explanation: "A coordinated pinch can place any digit from six through nine.",
          requirements: [
            requirement(ONES, "heaven", "toward", 1, {
              simultaneousGroup: "heaven-nine-pinch",
            }),
            requirement(ONES, "earth", "toward", 4, {
              simultaneousGroup: "heaven-nine-pinch",
            }),
          ],
        },
      ),
      targetStep(
        "heaven-six-clear",
        6,
        0,
        "Clear 6: lower the earth bead first, then lift the heaven bead.",
        "For a high-to-low clearing movement, the earth bead leaves the bar before the heaven bead.",
        ONES,
        {
          name: "Two-step clearing",
          formula: "6 − 6 = 0",
          explanation: "Clearing in physical order keeps the fingers from crossing at the bar.",
          requirements: [
            requirement(ONES, "earth", "away", 1, {
              actionOrder: 1,
              orderedGroup: "heaven-six-clear",
            }),
            requirement(ONES, "heaven", "away", 1, {
              actionOrder: 2,
              orderedGroup: "heaven-six-clear",
            }),
          ],
        },
      ),
    ],
  },
  {
    id: "place-value",
    title: "Place value",
    description: "Read each rod by its distance from the units marker.",
    steps: [
      targetStep(
        "place-ten",
        0,
        10,
        "Raise one earth bead on the tens rod to make 10.",
        "Each step left multiplies the same bead pattern by ten.",
        TENS,
      ),
      targetStep(
        "place-twenty-five",
        10,
        25,
        "Represent 25: two on the tens rod and five on the ones rod.",
        "Build 2 × 10, then bring the ones heaven bead to the bar.",
        TENS,
      ),
      targetStep(
        "place-one-oh-eight",
        25,
        108,
        "Represent 108, keeping the tens rod completely clear.",
        "Set 1 on hundreds, 0 on tens, and 8 on ones.",
        HUNDREDS,
      ),
    ],
  },
  {
    id: "direct-operations",
    title: "Direct operations",
    description: "Add or remove available beads without exchanging across five or ten.",
    focusTechnique: "direct",
    steps: [
      targetStep(
        "direct-three",
        0,
        3,
        "Set 3 on the ones rod.",
        "Raise three earth beads with the thumb.",
        ONES,
        {
          name: "Direct movement",
          formula: "0 + 3 = 3",
          explanation: "Available earth beads move directly toward the bar.",
          requirements: [requirement(ONES, "earth", "toward", 3)],
        },
      ),
      targetStep(
        "direct-plus-five",
        3,
        8,
        "Add 5 directly by bringing the heaven bead to the bar.",
        "The earth beads stay in place: 3 + 5 = 8.",
        ONES,
        {
          name: "Direct movement",
          formula: "3 + 5 = 8",
          explanation: "The heaven bead is available, so no exchange is needed.",
          requirements: [requirement(ONES, "heaven", "toward", 1)],
        },
      ),
      targetStep(
        "direct-plus-ten",
        8,
        18,
        "Add 10 by raising one earth bead on the tens rod.",
        "Move left one rod; the ones rod remains 8.",
        TENS,
        {
          name: "Direct movement",
          formula: "8 + 10 = 18",
          explanation: "One earth bead on the tens rod adds ten directly.",
          requirements: [requirement(TENS, "earth", "toward", 1)],
        },
      ),
      targetStep(
        "direct-minus-ten",
        18,
        8,
        "Subtract 10 by clearing that same tens bead.",
        "Use the index finger to move the tens earth bead away from the bar.",
        TENS,
        {
          name: "Direct movement",
          formula: "18 − 10 = 8",
          explanation: "Removing an available tens bead subtracts ten directly.",
          requirements: [requirement(TENS, "earth", "away", 1)],
        },
      ),
    ],
  },
  {
    id: "friends-of-five",
    title: "Friends of five",
    description: "Exchange with the heaven bead when the earth deck runs out of room.",
    focusTechnique: "five-complement",
    steps: [
      targetStep(
        "five-plus-three",
        4,
        7,
        "Starting at 4, add 3 as +5 −2.",
        "With the index finger, bring the heaven bead down, then clear two earth beads in a second movement.",
        ONES,
        {
          name: "Five complement",
          formula: "+3 = +5 − 2",
          explanation: "Three and two are friends because they complete five.",
          requirements: [
            requirement(ONES, "heaven", "toward", 1, {
              actionOrder: 1,
              orderedGroup: "five-plus-three",
            }),
            requirement(ONES, "earth", "away", 2, {
              actionOrder: 2,
              orderedGroup: "five-plus-three",
            }),
          ],
        },
      ),
      targetStep(
        "five-minus-three",
        7,
        4,
        "Starting at 7, subtract 3 as +2 −5.",
        "Return two earth beads first, then clear the heaven bead.",
        ONES,
        {
          name: "Five complement",
          formula: "−3 = +2 − 5",
          explanation: "Undo the exchange using the same friend pair, 3 and 2.",
          requirements: [
            requirement(ONES, "earth", "toward", 2, {
              actionOrder: 1,
              orderedGroup: "five-minus-three",
            }),
            requirement(ONES, "heaven", "away", 1, {
              actionOrder: 2,
              orderedGroup: "five-minus-three",
            }),
          ],
        },
      ),
      targetStep(
        "five-plus-four",
        3,
        7,
        "Starting at 3, add 4 as +5 −1.",
        "Four and one are the second pair of friends of five.",
        ONES,
        {
          name: "Five complement",
          formula: "+4 = +5 − 1",
          explanation: "Exchange one excess earth bead for the heaven bead.",
          requirements: [
            requirement(ONES, "heaven", "toward", 1, {
              actionOrder: 1,
              orderedGroup: "five-plus-four",
            }),
            requirement(ONES, "earth", "away", 1, {
              actionOrder: 2,
              orderedGroup: "five-plus-four",
            }),
          ],
        },
      ),
      targetStep(
        "five-minus-four",
        6,
        2,
        "Starting at 6, subtract 4 as +1 −5.",
        "Return one earth bead first, then clear five.",
        ONES,
        {
          name: "Five complement",
          formula: "−4 = +1 − 5",
          explanation: "The friend of four is one.",
          requirements: [
            requirement(ONES, "earth", "toward", 1, {
              actionOrder: 1,
              orderedGroup: "five-minus-four",
            }),
            requirement(ONES, "heaven", "away", 1, {
              actionOrder: 2,
              orderedGroup: "five-minus-four",
            }),
          ],
        },
      ),
    ],
  },
  {
    id: "friends-of-ten",
    title: "Friends of ten",
    description: "Carry or borrow one bead on the rod immediately to the left.",
    focusTechnique: "ten-complement",
    steps: [
      targetStep(
        "ten-plus-four",
        8,
        12,
        "Starting at 8, add 4 as −6 +10.",
        "Clear the ones earth bead, clear the heaven bead, then raise one tens bead.",
        ONES,
        {
          name: "Ten complement",
          formula: "+4 = −6 + 10",
          explanation: "Four and six complete ten, so exchange across the next rod.",
          requirements: [
            requirement(ONES, "earth", "away", 1, {
              actionOrder: 1,
              orderedGroup: "ten-plus-four",
            }),
            requirement(ONES, "heaven", "away", 1, {
              actionOrder: 2,
              orderedGroup: "ten-plus-four",
            }),
            requirement(TENS, "earth", "toward", 1, {
              actionOrder: 3,
              orderedGroup: "ten-plus-four",
            }),
          ],
        },
      ),
      targetStep(
        "ten-minus-four",
        12,
        8,
        "Starting at 12, subtract 4 as −10 +6.",
        "Clear one tens bead, then add five and one on the ones rod.",
        TENS,
        {
          name: "Ten complement",
          formula: "−4 = −10 + 6",
          explanation: "Borrow the friend of four from the neighboring rod.",
          requirements: [
            requirement(TENS, "earth", "away", 1, {
              actionOrder: 1,
              orderedGroup: "ten-minus-four",
            }),
            requirement(ONES, "heaven", "toward", 1, {
              actionOrder: 2,
              orderedGroup: "ten-minus-four",
              simultaneousGroup: "ten-minus-four-add-six",
            }),
            requirement(ONES, "earth", "toward", 1, {
              actionOrder: 2,
              orderedGroup: "ten-minus-four",
              simultaneousGroup: "ten-minus-four-add-six",
            }),
          ],
        },
      ),
      targetStep(
        "ten-plus-nine",
        7,
        16,
        "Starting at 7, add 9 as −1 +10.",
        "Clear one earth bead from ones, then raise one tens bead.",
        ONES,
        {
          name: "Ten complement",
          formula: "+9 = −1 + 10",
          explanation: "Nine and one complete ten.",
          requirements: [
            requirement(ONES, "earth", "away", 1, {
              actionOrder: 1,
              orderedGroup: "ten-plus-nine",
            }),
            requirement(TENS, "earth", "toward", 1, {
              actionOrder: 2,
              orderedGroup: "ten-plus-nine",
            }),
          ],
        },
      ),
      targetStep(
        "ten-minus-nine",
        16,
        7,
        "Starting at 16, subtract 9 as −10 +1.",
        "Clear the tens bead and return one earth bead on ones.",
        TENS,
        {
          name: "Ten complement",
          formula: "−9 = −10 + 1",
          explanation: "Reverse the nine-and-one exchange.",
          requirements: [
            requirement(TENS, "earth", "away", 1, {
              actionOrder: 1,
              orderedGroup: "ten-minus-nine",
            }),
            requirement(ONES, "earth", "toward", 1, {
              actionOrder: 2,
              orderedGroup: "ten-minus-nine",
            }),
          ],
        },
      ),
    ],
  },
  {
    id: "combined-complements",
    title: "Combined complements",
    description: "Cross ten and exchange five on the same ones rod.",
    focusTechnique: "combined-complement",
    steps: [
      targetStep(
        "combined-plus-seven",
        6,
        13,
        "Starting at 6, add 7 as +2 −5 +10.",
        "On ones, raise two earth beads and clear the heaven bead; then raise one tens bead.",
        ONES,
        {
          name: "Combined complement",
          formula: "+7 = +2 − 5 + 10",
          explanation: "Remove seven's friend of ten as +2 −5 on ones, then complete the carry.",
          requirements: [
            requirement(ONES, "earth", "toward", 2, {
              actionOrder: 1,
              orderedGroup: "combined-plus-seven",
            }),
            requirement(ONES, "heaven", "away", 1, {
              actionOrder: 2,
              orderedGroup: "combined-plus-seven",
            }),
            requirement(TENS, "earth", "toward", 1, {
              actionOrder: 3,
              orderedGroup: "combined-plus-seven",
            }),
          ],
        },
      ),
      targetStep(
        "combined-minus-seven",
        13,
        6,
        "Starting at 13, subtract 7 as −10 +5 −2.",
        "Clear one tens bead. On ones, bring the heaven bead down and clear two earth beads.",
        TENS,
        {
          name: "Combined complement",
          formula: "−7 = −10 + 5 − 2",
          explanation: "After exchanging ten, add the friend three as +5 −2 on ones.",
          requirements: [
            requirement(TENS, "earth", "away", 1, {
              actionOrder: 1,
              orderedGroup: "combined-minus-seven",
            }),
            requirement(ONES, "heaven", "toward", 1, {
              actionOrder: 2,
              orderedGroup: "combined-minus-seven",
            }),
            requirement(ONES, "earth", "away", 2, {
              actionOrder: 3,
              orderedGroup: "combined-minus-seven",
            }),
          ],
        },
      ),
    ],
  },
  {
    id: "carry-and-borrow",
    title: "Carry and borrow",
    description: "Apply complements inside real two-digit calculations.",
    steps: [
      targetStep(
        "carry-twenty-seven",
        27,
        35,
        "Calculate 27 + 8. Use −2 +10 across the two rods.",
        "Clear two earth beads from ones, then raise one tens bead.",
        ONES,
        {
          name: "Carry",
          formula: "27 + 8 = 27 − 2 + 10",
          explanation: "The carry is a physical exchange between neighboring rods.",
          requirements: [
            requirement(ONES, "earth", "away", 2, {
              actionOrder: 1,
              orderedGroup: "carry-twenty-seven",
            }),
            requirement(TENS, "earth", "toward", 1, {
              actionOrder: 2,
              orderedGroup: "carry-twenty-seven",
            }),
          ],
        },
      ),
      targetStep(
        "borrow-thirty-one",
        31,
        24,
        "Calculate 31 − 7. Use −10 +3 on the ones rod.",
        "Clear one tens bead, then raise three earth beads on ones.",
        TENS,
        {
          name: "Borrow",
          formula: "31 − 7 = 31 − 10 + 3",
          explanation: "Seven and three complete ten.",
          requirements: [
            requirement(TENS, "earth", "away", 1, {
              actionOrder: 1,
              orderedGroup: "borrow-thirty-one",
            }),
            requirement(ONES, "earth", "toward", 3, {
              actionOrder: 2,
              orderedGroup: "borrow-thirty-one",
            }),
          ],
        },
      ),
    ],
  },
  {
    id: "binary-basics",
    title: "Binary comparison",
    description: "Compare decimal place value with powers of two.",
    steps: [
      {
        id: "binary-one",
        instruction: "Switch to binary and turn on 2⁰ to represent 1.",
        hint: "The rightmost bit is worth one. Tap it or focus it and press Space.",
        targetNumber: 1,
        validate: (number, _columns, bits) => number === 1 && bits[7],
        targetFocusIndex: 7,
        isBinary: true,
        presetNumber: 0,
      },
      {
        id: "binary-two",
        instruction: "Turn off 2⁰ and turn on 2¹ to represent 2.",
        hint: "Moving one place left doubles the value in base two.",
        targetNumber: 2,
        validate: (number, _columns, bits) => number === 2 && bits[6] && !bits[7],
        targetFocusIndex: 6,
        isBinary: true,
        presetNumber: 1,
      },
      {
        id: "binary-ten",
        instruction: "Represent 10 by combining the bits for 8 and 2.",
        hint: "10 = 2³ + 2¹. Keep every other bit off.",
        targetNumber: 10,
        validate: (number, _columns, bits) => number === 10 && bits[4] && bits[6]
          && bits.filter(Boolean).length === 2,
        targetFocusIndex: 4,
        isBinary: true,
        presetNumber: 2,
      },
    ],
  },
]

interface TutorialModeProps {
  activeSorobanActionIds?: ReadonlySet<number>
  currentNumber: number
  isBinaryMode: boolean
  columnStates: SorobanState[]
  binaryBits: BinaryState
  sorobanMoves: readonly SorobanMove[]
  onSetColumnStates: (states: SorobanState[]) => void
  onSetBinaryBits: (bits: BinaryState) => void
  onSetBinaryMode: (isBinary: boolean) => void
  onRequestFocus: (index: number, isBinary: boolean) => void
}

export function TutorialMode({
  activeSorobanActionIds = NO_ACTIVE_SOROBAN_ACTIONS,
  currentNumber,
  isBinaryMode,
  columnStates,
  binaryBits,
  sorobanMoves,
  onSetColumnStates,
  onSetBinaryBits,
  onSetBinaryMode,
  onRequestFocus,
}: TutorialModeProps) {
  const [activeLessonIndex, setActiveLessonIndex] = useState(0)
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [showHint, setShowHint] = useState(false)
  const [isStepReady, setIsStepReady] = useState(false)
  const [courseComplete, setCourseComplete] = useState(false)

  const currentLesson = tutorialLessons[activeLessonIndex]
  const currentStep = currentLesson.steps[activeStepIndex]

  const initializeStep = useCallback((step: TutorialStep, focus = true) => {
    setShowHint(false)

    if (step.isBinary !== isBinaryMode) onSetBinaryMode(step.isBinary)

    if (step.isBinary) onSetBinaryBits(numberToBinaryState(step.presetNumber))
    else onSetColumnStates(numberToSorobanStates(step.presetNumber))

    if (focus) onRequestFocus(step.targetFocusIndex, step.isBinary)
  }, [isBinaryMode, onRequestFocus, onSetBinaryBits, onSetBinaryMode, onSetColumnStates])

  useEffect(() => {
    setIsStepReady(false)
    initializeStep(currentStep, false)
    const frame = requestAnimationFrame(() => {
      setIsStepReady(true)
      onRequestFocus(currentStep.targetFocusIndex, currentStep.isBinary)
    })
    return () => cancelAnimationFrame(frame)
  }, [currentStep, initializeStep, onRequestFocus])

  const techniqueProgress = getTechniqueProgress(
    sorobanMoves,
    currentStep.technique?.requirements ?? [],
    {
      activeActionIds: activeSorobanActionIds,
      exact: currentStep.technique !== undefined,
    },
  )
  const hasCorrectValue = isStepReady
    && currentStep.validate(currentNumber, columnStates, binaryBits)
  const isStepComplete = hasCorrectValue && techniqueProgress.isComplete
  const progressPercent = Math.round(
    ((activeStepIndex + (isStepComplete ? 1 : 0)) / currentLesson.steps.length) * 100,
  )

  const goToLesson = (lessonIndex: number) => {
    setCourseComplete(false)
    setActiveLessonIndex(lessonIndex)
    setActiveStepIndex(0)
  }

  const handleNextStep = () => {
    if (!isStepComplete) return
    if (activeStepIndex < currentLesson.steps.length - 1) {
      setActiveStepIndex((previous) => previous + 1)
      return
    }
    if (activeLessonIndex < tutorialLessons.length - 1) {
      setActiveLessonIndex((previous) => previous + 1)
      setActiveStepIndex(0)
      return
    }
    setCourseComplete(true)
  }

  const handlePreviousStep = () => {
    if (activeStepIndex > 0) {
      setActiveStepIndex((previous) => previous - 1)
      return
    }
    if (activeLessonIndex > 0) {
      const previousLessonIndex = activeLessonIndex - 1
      setActiveLessonIndex(previousLessonIndex)
      setActiveStepIndex(tutorialLessons[previousLessonIndex].steps.length - 1)
    }
  }

  if (courseComplete) {
    return (
      <Card className="tutorial-panel tutorial-complete">
        <CardContent className="grid place-items-center gap-4 p-6 text-center">
          <span className="tutorial-complete-mark" aria-hidden="true">
            <Trophy />
          </span>
          <div>
            <p className="workspace-kicker">Course complete</p>
            <h2 className="text-2xl font-bold">The exchanges are in your hands</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Continue in Training to build accuracy before speed.
            </p>
          </div>
          <Button onClick={() => goToLesson(0)} variant="outline" className="min-h-11">
            <RotateCcw />
            Practice again
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="tutorial-panel">
      <CardHeader className="tutorial-header">
        <div className="tutorial-header-row">
          <label className="tutorial-lesson-picker">
            <span>Lesson</span>
            <select
              value={activeLessonIndex}
              onChange={(event) => goToLesson(Number(event.target.value))}
              aria-label="Choose a tutorial lesson"
            >
              {tutorialLessons.map((lesson, index) => (
                <option key={lesson.id} value={index}>
                  {index + 1}. {lesson.title}
                </option>
              ))}
            </select>
          </label>
          <div className="tutorial-step-navigation">
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              aria-label="Previous tutorial step"
              onClick={handlePreviousStep}
              disabled={activeLessonIndex === 0 && activeStepIndex === 0}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              aria-label="Next tutorial step"
              onClick={handleNextStep}
              disabled={!isStepComplete}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <Badge variant="outline" className="tutorial-badge">
          <BookOpen />
          {activeLessonIndex + 1} of {tutorialLessons.length}
        </Badge>
        <h2 className="font-semibold leading-none tracking-tight">
          {currentLesson.title}
        </h2>
        <p>{currentLesson.description}</p>
      </CardHeader>

      <CardContent className="tutorial-content">
        <div className="tutorial-progress">
          <div>
            <span>Step {activeStepIndex + 1} of {currentLesson.steps.length}</span>
            <span>{progressPercent}%</span>
          </div>
          <Progress
            value={progressPercent}
            aria-label={`Lesson progress: ${progressPercent}%`}
          />
        </div>

        <section className="tutorial-instruction" aria-labelledby="current-instruction">
          <div>
            <span>Make {currentStep.targetNumber.toLocaleString()}</span>
            <strong id="current-instruction">{currentStep.instruction}</strong>
          </div>
        </section>

        {currentStep.technique && (
          <section className="technique-card" aria-label={`${currentStep.technique.name} movement guide`}>
            <div className="technique-icon" aria-hidden="true"><Hand /></div>
            <div>
              <span>{currentStep.technique.name}</span>
              <strong>{currentStep.technique.formula}</strong>
              <p>{currentStep.technique.explanation}</p>
            </div>
            <Badge variant={techniqueProgress.isComplete ? "default" : "secondary"}>
              Moves {techniqueProgress.matchedCount}/{techniqueProgress.totalCount}
            </Badge>
          </section>
        )}

        <div className="tutorial-feedback" role="status" aria-live="polite">
          {isStepComplete ? (
            <>
              <CheckCircle className="text-soroban-correct" />
              <div>
                <strong>Correct movement</strong>
                <span>The value and physical exchange both match.</span>
              </div>
              <Button onClick={handleNextStep} className="min-h-11">
                {activeLessonIndex === tutorialLessons.length - 1
                  && activeStepIndex === currentLesson.steps.length - 1
                  ? "Finish"
                  : "Next"}
                <ArrowRight />
              </Button>
            </>
          ) : (
            <>
              <HelpCircle />
              <div>
                <strong>
                  {techniqueProgress.unexpectedMoveIndexes.length > 0
                    ? "Reset and retry this movement"
                    : hasCorrectValue
                      ? "Use the taught exchange"
                      : "Work on the instrument"}
                </strong>
                {showHint ? (
                  <span>
                    {techniqueProgress.unexpectedMoveIndexes.length > 0
                      ? `An extra movement changed the taught path. Press Reset, then ${currentStep.hint}`
                      : currentStep.hint}
                  </span>
                ) : (
                  <Button
                    variant="link"
                    className="tutorial-hint-button"
                    onClick={() => setShowHint(true)}
                  >
                    Reveal hint
                  </Button>
                )}
              </div>
              <Button
                variant="ghost"
                onClick={() => initializeStep(currentStep)}
                className="min-h-11 text-muted-foreground"
              >
                <RotateCcw />
                Reset
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
