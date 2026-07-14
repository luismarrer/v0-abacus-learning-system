import { describe, expect, it } from "vitest"
import {
  describeTechnique,
  generateOperationChallenge,
  isOperationChallengeComplete,
  PRACTICE_TECHNIQUE_FOCUSES,
  type OperationChallenge,
  type PracticeOperation,
} from "./soroban-challenges"
import {
  classifySingleDigitOperation,
  getTechniqueProgress,
  SOROBAN_TECHNIQUES,
  type SorobanMove,
} from "./soroban-operations"

function prefixTransitionIsDirect(start: number, result: number) {
  const startPrefix = Math.floor(start / 10)
  const resultPrefix = Math.floor(result / 10)
  if (startPrefix === resultPrefix) return true
  const operation = resultPrefix > startPrefix ? "addition" : "subtraction"
  const startDigit = startPrefix % 10
  const classification = classifySingleDigitOperation(startDigit, 1, operation)
  return classification.technique === "direct" && classification.carry === 0
}

function sequenceRandom(seedSample: number, prefixSample: number) {
  let callCount = 0
  return () => {
    callCount += 1
    return callCount === 1 ? seedSample : prefixSample
  }
}

describe("soroban challenge generation", () => {
  it("covers every seed bucket across range boundaries", () => {
    const operations: readonly PracticeOperation[] = ["addition", "subtraction"]
    const maxNumbers = [9, 99, 999, 9_999, 999_999_999] as const
    const seedSamples = Array.from({ length: 180 }, (_, index) => (index + 0.5) / 180)
    const prefixSamples = [0, 0.5, 0.999999999] as const
    const issues: string[] = []
    let generatedCount = 0
    const recordIssue = (issue: string) => {
      if (issues.length < 20) issues.push(issue)
    }

    for (const operation of operations) {
      for (const focus of PRACTICE_TECHNIQUE_FOCUSES) {
        for (const maxNumber of maxNumbers) {
          const unavailableAtSingleDigitRange = maxNumber === 9
            && (focus === "ten-complement" || focus === "combined-complement")
          if (unavailableAtSingleDigitRange) {
            expect(() => generateOperationChallenge(operation, focus, maxNumber))
              .toThrow(RangeError)
            continue
          }

          const observedTechniques = new Set<string>()
          for (const seedSample of seedSamples) {
            for (const prefixSample of prefixSamples) {
              const challenge = generateOperationChallenge(
                operation,
                focus,
                maxNumber,
                sequenceRandom(seedSample, prefixSample),
              )
              generatedCount += 1
              observedTechniques.add(challenge.technique)

              const expectedResult = operation === "addition"
                ? challenge.start + challenge.operand
                : challenge.start - challenge.operand
              const context = `${operation}/${focus}/${maxNumber}/${seedSample}/${prefixSample}`
              if (challenge.result !== expectedResult) recordIssue(`${context}: arithmetic`)
              if (challenge.start < 0 || challenge.start > maxNumber) {
                recordIssue(`${context}: start out of range`)
              }
              if (challenge.result < 0 || challenge.result > maxNumber) {
                recordIssue(`${context}: result out of range`)
              }
              if (focus !== "mixed" && challenge.technique !== focus) {
                recordIssue(`${context}: generated ${challenge.technique}`)
              }
              if (challenge.requirements.length === 0) {
                recordIssue(`${context}: no movement requirements`)
              }
              if (
                (focus === "ten-complement" || focus === "combined-complement")
                && !prefixTransitionIsDirect(challenge.start, challenge.result)
              ) {
                recordIssue(`${context}: cascading prefix transition`)
              }
            }
          }

          if (focus === "mixed") {
            const expectedTechniques = maxNumber === 9
              ? ["direct", "five-complement"]
              : SOROBAN_TECHNIQUES
            for (const technique of expectedTechniques) {
              if (!observedTechniques.has(technique)) {
                recordIssue(`${operation}/mixed/${maxNumber}: missing ${technique}`)
              }
            }
          }
        }
      }
    }

    expect(generatedCount).toBe(24_840)
    expect(issues).toEqual([])
  })

  it("is deterministic with an injected random source", () => {
    const first = generateOperationChallenge("addition", "mixed", 99, () => 0.42)
    const second = generateOperationChallenge("addition", "mixed", 99, () => 0.42)

    expect(first).toEqual(second)
  })

  it("exposes a focused practice option for every Soroban technique", () => {
    const availableFocuses = new Set(PRACTICE_TECHNIQUE_FOCUSES)

    for (const technique of SOROBAN_TECHNIQUES) {
      expect(availableFocuses.has(technique)).toBe(true)
    }
  })

  it("adds authentic action constraints to generated two-deck movements", () => {
    const additions = Array.from({ length: 200 }, (_, index) => (
      generateOperationChallenge("addition", "direct", 99, () => index / 200)
    ))
    const subtractions = Array.from({ length: 200 }, (_, index) => (
      generateOperationChallenge("subtraction", "direct", 99, () => index / 200)
    ))
    const pinchRequirements = additions
      .map((challenge) => challenge.requirements.filter((movement) => (
        movement.simultaneousGroup !== undefined
      )))
      .find((requirements) => requirements.length === 2)
    const clearRequirements = subtractions
      .map((challenge) => challenge.requirements.filter((movement) => (
        movement.orderedGroup !== undefined
      )))
      .find((requirements) => requirements.length === 2)

    expect(pinchRequirements?.map(({ direction }) => direction)).toEqual(["toward", "toward"])
    expect(new Set(pinchRequirements?.map(({ simultaneousGroup }) => simultaneousGroup)).size)
      .toBe(1)
    expect(clearRequirements).toEqual(expect.arrayContaining([
      expect.objectContaining({ deck: "earth", direction: "away", actionOrder: 1 }),
      expect.objectContaining({ deck: "heaven", direction: "away", actionOrder: 2 }),
    ]))
  })

  it("includes combined complements in mixed practice", () => {
    const techniques = new Set(
      Array.from({ length: 200 }, (_, index) => generateOperationChallenge(
        "addition",
        "mixed",
        99,
        () => index / 200,
      ).technique),
    )

    expect(techniques.has("combined-complement")).toBe(true)
  })

  it("describes the exchange without revealing the result", () => {
    const addition = generateOperationChallenge("addition", "five-complement", 99, () => 0)
    const subtraction = generateOperationChallenge("subtraction", "five-complement", 99, () => 0)

    expect(describeTechnique(addition)).toMatch(/^\+5 − [1-4]$/)
    expect(describeTechnique(subtraction)).toMatch(/^\+[1-4] − 5$/)
    expect(describeTechnique(addition)).not.toContain("=")
    expect(describeTechnique(subtraction)).not.toContain("=")
  })

  it("describes both stages of a combined complement", () => {
    const addition = generateOperationChallenge("addition", "combined-complement", 99, () => 0)
    const subtraction = generateOperationChallenge("subtraction", "combined-complement", 99, () => 0)

    expect(describeTechnique(addition)).toMatch(/^\+[1-4] − 5 \+ 10$/)
    expect(describeTechnique(subtraction)).toMatch(/^−10 \+ 5 − [1-4]$/)
    for (const challenge of [addition, subtraction]) {
      expect(challenge.requirements).toHaveLength(3)
    }
    const additionExchange = addition.requirements.filter(({ columnIndex }) => columnIndex === 8)
    const subtractionExchange = subtraction.requirements.filter(({ columnIndex }) => columnIndex === 8)

    expect(additionExchange).toEqual(expect.arrayContaining([
      expect.objectContaining({ deck: "earth", direction: "toward", actionOrder: 1 }),
      expect.objectContaining({ deck: "heaven", direction: "away", actionOrder: 2 }),
    ]))
    expect(subtractionExchange).toEqual(expect.arrayContaining([
      expect.objectContaining({ deck: "heaven", direction: "toward", actionOrder: 2 }),
      expect.objectContaining({ deck: "earth", direction: "away", actionOrder: 3 }),
    ]))
    expect(addition.requirements.find(({ columnIndex }) => columnIndex === 7))
      .toEqual(expect.objectContaining({ direction: "toward", actionOrder: 3 }))
    expect(subtraction.requirements.find(({ columnIndex }) => columnIndex === 7))
      .toEqual(expect.objectContaining({ direction: "away", actionOrder: 1 }))
  })

  it("enforces the official cross-rod carry and borrow sequence", () => {
    const addition = generateOperationChallenge("addition", "combined-complement", 99, () => 0)
    const subtraction = generateOperationChallenge("subtraction", "combined-complement", 99, () => 0)
    const asMoves = (challenge: OperationChallenge) => challenge.requirements
      .map((requirement) => ({
        ...requirement,
        fromDigit: 0,
        toDigit: 1,
      }))
      .sort((left, right) => (left.actionOrder ?? 0) - (right.actionOrder ?? 0))

    const additionMoves = asMoves(addition)
    const subtractionMoves = asMoves(subtraction)

    expect(getTechniqueProgress(additionMoves, addition.requirements, { exact: true }).isComplete)
      .toBe(true)
    expect(getTechniqueProgress(
      [...additionMoves].reverse(),
      addition.requirements,
      { exact: true },
    ).isComplete).toBe(false)
    expect(getTechniqueProgress(
      subtractionMoves,
      subtraction.requirements,
      { exact: true },
    ).isComplete).toBe(true)
    expect(getTechniqueProgress(
      [...subtractionMoves].reverse(),
      subtraction.requirements,
      { exact: true },
    ).isComplete).toBe(false)
  })

  it("orders five exchanges by the deck moving toward the beam", () => {
    const addition = generateOperationChallenge("addition", "five-complement", 99, () => 0)
    const subtraction = generateOperationChallenge("subtraction", "five-complement", 99, () => 0)

    expect(addition.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({ deck: "heaven", direction: "toward", actionOrder: 1 }),
      expect.objectContaining({ deck: "earth", direction: "away", actionOrder: 2 }),
    ]))
    expect(subtraction.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({ deck: "earth", direction: "toward", actionOrder: 1 }),
      expect.objectContaining({ deck: "heaven", direction: "away", actionOrder: 2 }),
    ]))
  })

  it("does not accept the final number without the physical movements", () => {
    const challenge = generateOperationChallenge("addition", "five-complement", 99, () => 0.4)
    const matchingMoves = challenge.requirements.map((requirement) => ({
      ...requirement,
      fromDigit: 0,
      toDigit: 1,
    }))

    expect(isOperationChallengeComplete(challenge.result, challenge, [])).toBe(false)
    expect(isOperationChallengeComplete(challenge.result, challenge, matchingMoves)).toBe(true)
    expect(isOperationChallengeComplete(challenge.result + 1, challenge, matchingMoves)).toBe(false)
  })

  it("rejects a detour even when it contains the required moves and final number", () => {
    const challenge = {
      start: 4,
      operand: 3,
      result: 7,
      operation: "addition",
      technique: "five-complement",
      requirements: [
        {
          columnIndex: 8,
          deck: "heaven",
          direction: "toward",
          beadCount: 1,
          orderedGroup: "column-8-exchange-five",
          actionOrder: 1,
        },
        {
          columnIndex: 8,
          deck: "earth",
          direction: "away",
          beadCount: 2,
          orderedGroup: "column-8-exchange-five",
          actionOrder: 2,
        },
      ],
    } satisfies OperationChallenge
    const expectedMoves: readonly SorobanMove[] = [
      {
        columnIndex: 8,
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        fromDigit: 4,
        toDigit: 9,
      },
      {
        columnIndex: 8,
        deck: "earth",
        direction: "away",
        beadCount: 2,
        fromDigit: 9,
        toDigit: 7,
      },
    ]
    const detourMoves: readonly SorobanMove[] = [
      {
        columnIndex: 8,
        deck: "earth",
        direction: "away",
        beadCount: 4,
        fromDigit: 4,
        toDigit: 0,
      },
      {
        columnIndex: 8,
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        fromDigit: 0,
        toDigit: 5,
      },
      {
        columnIndex: 8,
        deck: "earth",
        direction: "toward",
        beadCount: 2,
        fromDigit: 5,
        toDigit: 7,
      },
      {
        columnIndex: 8,
        deck: "earth",
        direction: "away",
        beadCount: 2,
        fromDigit: 7,
        toDigit: 5,
      },
      {
        columnIndex: 8,
        deck: "earth",
        direction: "toward",
        beadCount: 2,
        fromDigit: 5,
        toDigit: 7,
      },
    ]

    expect(getTechniqueProgress(detourMoves, challenge.requirements)).toMatchObject({
      isComplete: true,
      unexpectedMoveIndexes: [0, 2, 4],
    })
    expect(getTechniqueProgress(
      detourMoves,
      challenge.requirements,
      { exact: true },
    )).toMatchObject({
      isComplete: false,
      unexpectedMoveIndexes: [0, 2, 4],
    })
    expect(isOperationChallengeComplete(challenge.result, challenge, expectedMoves)).toBe(true)
    expect(isOperationChallengeComplete(challenge.result, challenge, detourMoves)).toBe(false)
  })

  it("rejects invalid ranges and random sources", () => {
    expect(() => generateOperationChallenge("addition", "direct", 8)).toThrow(RangeError)
    expect(() => generateOperationChallenge("addition", "ten-complement", 9)).toThrow(RangeError)
    expect(() => generateOperationChallenge("addition", "combined-complement", 9))
      .toThrow(RangeError)
    expect(() => generateOperationChallenge("addition", "direct", 99, () => Number.NaN))
      .toThrow(RangeError)
  })
})
