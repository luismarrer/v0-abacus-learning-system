import { describe, expect, it } from "vitest"
import {
  numberToBinaryState,
  numberToSorobanStates,
  SOROBAN_COLUMN_COUNT,
} from "@/lib/abacus-math"
import { PRACTICE_TECHNIQUE_FOCUSES } from "@/lib/soroban-challenges"
import { getTechniqueProgress, SOROBAN_TECHNIQUES } from "@/lib/soroban-operations"
import { tutorialLessons } from "./tutorial-mode"

describe("soroban tutorial curriculum", () => {
  it("uses unique lesson and step identifiers", () => {
    const lessonIds = tutorialLessons.map((lesson) => lesson.id)
    const stepIds = tutorialLessons.flatMap((lesson) => lesson.steps.map((step) => step.id))

    expect(new Set(lessonIds).size).toBe(lessonIds.length)
    expect(new Set(stepIds).size).toBe(stepIds.length)
  })

  it("has a canonical valid preset and target for every step", () => {
    for (const lesson of tutorialLessons) {
      for (const step of lesson.steps) {
        if (step.isBinary) {
          const targetBits = numberToBinaryState(step.targetNumber)
          expect(() => numberToBinaryState(step.presetNumber)).not.toThrow()
          expect(step.validate(step.targetNumber, numberToSorobanStates(0), targetBits)).toBe(true)
        } else {
          const targetColumns = numberToSorobanStates(step.targetNumber)
          expect(() => numberToSorobanStates(step.presetNumber)).not.toThrow()
          expect(step.validate(step.targetNumber, targetColumns, numberToBinaryState(0))).toBe(true)
        }
      }
    }
  })

  it("covers complements, carry, borrow, addition, and subtraction", () => {
    const lessonIds = new Set(tutorialLessons.map((lesson) => lesson.id))

    for (const lessonId of [
      "direct-operations",
      "friends-of-five",
      "friends-of-ten",
      "combined-complements",
      "carry-and-borrow",
    ]) {
      expect(lessonIds.has(lessonId)).toBe(true)
    }
  })

  it("provides a tutorial and focused practice for every Soroban technique", () => {
    const tutorialTechniques = new Set(
      tutorialLessons.flatMap((lesson) => lesson.focusTechnique ? [lesson.focusTechnique] : []),
    )
    const practiceTechniques = new Set(
      PRACTICE_TECHNIQUE_FOCUSES.filter((focus) => focus !== "mixed"),
    )

    for (const technique of SOROBAN_TECHNIQUES) {
      expect(tutorialTechniques.has(technique)).toBe(true)
      expect(practiceTechniques.has(technique)).toBe(true)
    }
  })

  it("does not complete a technique step from the final value alone", () => {
    const techniqueSteps = tutorialLessons.flatMap((lesson) => lesson.steps)
      .filter((step) => step.technique)

    expect(techniqueSteps.length).toBeGreaterThanOrEqual(10)
    for (const step of techniqueSteps) {
      const requirements = step.technique?.requirements ?? []
      expect(requirements.length).toBeGreaterThan(0)
      expect(getTechniqueProgress([], requirements).isComplete).toBe(false)
    }
  })

  it("focuses the rod used by the first ordered physical movement", () => {
    const orderedSteps = tutorialLessons.flatMap((lesson) => lesson.steps)
      .filter((step) => step.technique?.requirements.some((requirement) => (
        requirement.orderedGroup !== undefined
      )))

    expect(orderedSteps.length).toBeGreaterThan(0)
    for (const step of orderedSteps) {
      const requirements = step.technique?.requirements ?? []
      const firstActionOrder = Math.min(...requirements.flatMap((requirement) => (
        requirement.orderedGroup === undefined
          ? []
          : [requirement.actionOrder ?? 0]
      )))
      const firstMovementColumns = new Set(requirements.flatMap((requirement) => (
        requirement.orderedGroup !== undefined
          && (requirement.actionOrder ?? 0) === firstActionOrder
          ? [requirement.columnIndex]
          : []
      )))

      expect(
        firstMovementColumns.has(step.targetFocusIndex),
        `${step.id} should focus its first ordered movement`,
      ).toBe(true)
    }

    const placeTwentyFive = tutorialLessons
      .flatMap((lesson) => lesson.steps)
      .find((step) => step.id === "place-twenty-five")
    expect(placeTwentyFive?.targetFocusIndex).toBe(SOROBAN_COLUMN_COUNT - 2)
  })

  it("requires the taught grouped movement for every foundational earth step", () => {
    const earthLesson = tutorialLessons.find((lesson) => lesson.id === "earth-beads")
    const requirements = earthLesson?.steps.map((step) => step.technique?.requirements)

    expect(requirements).toEqual([
      [expect.objectContaining({
        columnIndex: SOROBAN_COLUMN_COUNT - 1,
        deck: "earth",
        direction: "toward",
        beadCount: 1,
      })],
      [expect.objectContaining({
        columnIndex: SOROBAN_COLUMN_COUNT - 1,
        deck: "earth",
        direction: "toward",
        beadCount: 2,
      })],
      [expect.objectContaining({
        columnIndex: SOROBAN_COLUMN_COUNT - 1,
        deck: "earth",
        direction: "toward",
        beadCount: 1,
      })],
    ])

    const detour = [
      {
        columnIndex: SOROBAN_COLUMN_COUNT - 1,
        deck: "earth" as const,
        direction: "toward" as const,
        beadCount: 4,
        fromDigit: 0,
        toDigit: 4,
      },
      {
        columnIndex: SOROBAN_COLUMN_COUNT - 1,
        deck: "earth" as const,
        direction: "away" as const,
        beadCount: 3,
        fromDigit: 4,
        toDigit: 1,
      },
    ]
    expect(getTechniqueProgress(
      detour,
      earthLesson?.steps[0].technique?.requirements ?? [],
      { exact: true },
    )).toMatchObject({
      isComplete: false,
      unexpectedMoveIndexes: [0, 1],
    })
  })

  it("teaches the two-finger pinch with both decks moving toward the bar", () => {
    const pinchStep = tutorialLessons
      .flatMap((lesson) => lesson.steps)
      .find((step) => step.id === "heaven-six-pinch")

    expect(pinchStep?.targetNumber).toBe(6)
    expect(pinchStep?.technique?.requirements).toEqual([
      expect.objectContaining({
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "heaven-six-pinch",
      }),
      expect.objectContaining({
        deck: "earth",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "heaven-six-pinch",
      }),
    ])
  })

  it("extends the coordinated pinch through nine and teaches clearing six", () => {
    const steps = tutorialLessons.flatMap((lesson) => lesson.steps)
    const nine = steps.find((step) => step.id === "heaven-nine-pinch")
    const clearSix = steps.find((step) => step.id === "heaven-six-clear")

    expect(nine).toMatchObject({ presetNumber: 0, targetNumber: 9 })
    expect(nine?.technique?.requirements).toEqual([
      expect.objectContaining({
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "heaven-nine-pinch",
      }),
      expect.objectContaining({
        deck: "earth",
        direction: "toward",
        beadCount: 4,
        simultaneousGroup: "heaven-nine-pinch",
      }),
    ])
    expect(clearSix).toMatchObject({ presetNumber: 6, targetNumber: 0 })
    expect(clearSix?.technique?.requirements.map(({ deck, direction, actionOrder }) => ({
      deck,
      direction,
      actionOrder,
    }))).toEqual([
      { deck: "earth", direction: "away", actionOrder: 1 },
      { deck: "heaven", direction: "away", actionOrder: 2 },
    ])
  })

  it("requires the physical movement for every direct-operation step", () => {
    const lesson = tutorialLessons.find((candidate) => candidate.id === "direct-operations")

    expect(lesson?.steps.map((step) => step.technique?.requirements)).toEqual([
      [expect.objectContaining({ deck: "earth", direction: "toward", beadCount: 3 })],
      [expect.objectContaining({ deck: "heaven", direction: "toward", beadCount: 1 })],
      [expect.objectContaining({ deck: "earth", direction: "toward", beadCount: 1 })],
      [expect.objectContaining({ deck: "earth", direction: "away", beadCount: 1 })],
    ])
  })

  it("teaches authentic six placement and clearing within ten complements", () => {
    const steps = tutorialLessons.flatMap((lesson) => lesson.steps)
    const addition = steps.find((step) => step.id === "ten-plus-four")
    const subtraction = steps.find((step) => step.id === "ten-minus-four")

    expect(addition?.technique?.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({
        deck: "earth",
        direction: "away",
        actionOrder: 1,
        orderedGroup: "ten-plus-four",
      }),
      expect.objectContaining({
        deck: "heaven",
        direction: "away",
        actionOrder: 2,
        orderedGroup: "ten-plus-four",
      }),
      expect.objectContaining({
        columnIndex: SOROBAN_COLUMN_COUNT - 2,
        direction: "toward",
        actionOrder: 3,
        orderedGroup: "ten-plus-four",
      }),
    ]))
    expect(subtraction?.technique?.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({
        deck: "heaven",
        direction: "toward",
        actionOrder: 2,
        orderedGroup: "ten-minus-four",
        simultaneousGroup: "ten-minus-four-add-six",
      }),
      expect.objectContaining({
        deck: "earth",
        direction: "toward",
        actionOrder: 2,
        orderedGroup: "ten-minus-four",
        simultaneousGroup: "ten-minus-four-add-six",
      }),
    ]))
  })

  it("orders five-complement exchanges in the physical direction of travel", () => {
    const steps = tutorialLessons.flatMap((lesson) => lesson.steps)

    for (const stepId of ["five-plus-three", "five-plus-four"]) {
      const requirements = steps.find((step) => step.id === stepId)?.technique?.requirements ?? []
      expect(requirements.map(({ deck, actionOrder }) => ({ deck, actionOrder }))).toEqual([
        { deck: "heaven", actionOrder: 1 },
        { deck: "earth", actionOrder: 2 },
      ])
      expect(new Set(requirements.map(({ orderedGroup }) => orderedGroup)).size).toBe(1)
    }

    for (const stepId of ["five-minus-three", "five-minus-four"]) {
      const requirements = steps.find((step) => step.id === stepId)?.technique?.requirements ?? []
      expect(requirements.map(({ deck, actionOrder }) => ({ deck, actionOrder }))).toEqual([
        { deck: "earth", actionOrder: 1 },
        { deck: "heaven", actionOrder: 2 },
      ])
      expect(new Set(requirements.map(({ orderedGroup }) => orderedGroup)).size).toBe(1)
    }
  })

  it("teaches both directions of the combined seven complement", () => {
    const combinedLesson = tutorialLessons.find((lesson) => lesson.id === "combined-complements")
    const addition = combinedLesson?.steps.find((step) => step.id === "combined-plus-seven")
    const subtraction = combinedLesson?.steps.find((step) => step.id === "combined-minus-seven")
    const ones = SOROBAN_COLUMN_COUNT - 1
    const tens = SOROBAN_COLUMN_COUNT - 2

    expect(addition).toMatchObject({ presetNumber: 6, targetNumber: 13 })
    expect(addition?.technique?.requirements).toEqual([
      {
        columnIndex: ones,
        deck: "earth",
        direction: "toward",
        beadCount: 2,
        actionOrder: 1,
        orderedGroup: "combined-plus-seven",
      },
      {
        columnIndex: ones,
        deck: "heaven",
        direction: "away",
        beadCount: 1,
        actionOrder: 2,
        orderedGroup: "combined-plus-seven",
      },
      {
        columnIndex: tens,
        deck: "earth",
        direction: "toward",
        beadCount: 1,
        actionOrder: 3,
        orderedGroup: "combined-plus-seven",
      },
    ])
    expect(subtraction).toMatchObject({ presetNumber: 13, targetNumber: 6 })
    expect(subtraction?.technique?.requirements).toEqual([
      {
        columnIndex: tens,
        deck: "earth",
        direction: "away",
        beadCount: 1,
        actionOrder: 1,
        orderedGroup: "combined-minus-seven",
      },
      {
        columnIndex: ones,
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        actionOrder: 2,
        orderedGroup: "combined-minus-seven",
      },
      {
        columnIndex: ones,
        deck: "earth",
        direction: "away",
        beadCount: 2,
        actionOrder: 3,
        orderedGroup: "combined-minus-seven",
      },
    ])
  })
})
