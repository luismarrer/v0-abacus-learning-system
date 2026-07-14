import { describe, expect, it } from "vitest"
import {
  applySorobanMove,
  appendSorobanMove,
  classifySingleDigitOperation,
  createSorobanMove,
  getTechniqueProgress,
  type SingleDigitOperation,
  type SorobanMove,
  type SorobanMoveRequirement,
  type SorobanTechnique,
} from "./soroban-operations"

const techniques = new Set<SorobanTechnique>([
  "direct",
  "five-complement",
  "ten-complement",
  "combined-complement",
])

function expectedTechnique(
  start: number,
  operand: number,
  operation: SingleDigitOperation,
): SorobanTechnique {
  const signedOperand = operation === "addition" ? operand : -operand
  const result = start + signedOperand
  const crossesTen = result < 0 || result > 9
  const resultDigit = (result + 10) % 10
  const crossesFive = (start < 5) !== (resultDigit < 5)
  const netDirection = operation === "addition" ? 1 : -1
  const earthDirection = Math.sign((resultDigit % 5) - (start % 5))

  if (!crossesTen) {
    return crossesFive && earthDirection === -netDirection
      ? "five-complement"
      : "direct"
  }

  return crossesFive && earthDirection === netDirection
    ? "combined-complement"
    : "ten-complement"
}

describe("classifySingleDigitOperation", () => {
  it("classifies every valid addition and subtraction", () => {
    const operations: readonly SingleDigitOperation[] = ["addition", "subtraction"]

    for (const operation of operations) {
      for (let start = 0; start <= 9; start += 1) {
        for (let operand = 1; operand <= 9; operand += 1) {
          const classification = classifySingleDigitOperation(start, operand, operation)
          const arithmeticResult = operation === "addition"
            ? start + operand
            : start - operand
          const expectedCarry = arithmeticResult > 9 ? 1 : arithmeticResult < 0 ? -1 : 0

          expect(classification).toEqual({
            start,
            operand,
            operation,
            technique: expectedTechnique(start, operand, operation),
            resultDigit: (arithmeticResult + 10) % 10,
            carry: expectedCarry,
          })
          expect(techniques.has(classification.technique)).toBe(true)
          expect(classification.resultDigit).toBeGreaterThanOrEqual(0)
          expect(classification.resultDigit).toBeLessThanOrEqual(9)
        }
      }
    }
  })

  it("distinguishes representative complement techniques", () => {
    expect(classifySingleDigitOperation(1, 3, "addition").technique).toBe("direct")
    expect(classifySingleDigitOperation(3, 2, "addition").technique).toBe("five-complement")
    expect(classifySingleDigitOperation(8, 4, "addition").technique).toBe("ten-complement")
    expect(classifySingleDigitOperation(6, 7, "addition").technique).toBe("combined-complement")

    expect(classifySingleDigitOperation(8, 2, "subtraction").technique).toBe("direct")
    expect(classifySingleDigitOperation(6, 3, "subtraction").technique).toBe("five-complement")
    expect(classifySingleDigitOperation(2, 8, "subtraction").technique).toBe("ten-complement")
    expect(classifySingleDigitOperation(3, 7, "subtraction").technique).toBe("combined-complement")
  })

  it.each([
    [-1, 1, "addition"],
    [10, 1, "addition"],
    [1.5, 1, "addition"],
    [0, 0, "addition"],
    [0, 10, "addition"],
    [0, 1.5, "addition"],
  ] as const)("rejects invalid operands (%s, %s)", (start, operand, operation) => {
    expect(() => classifySingleDigitOperation(start, operand, operation)).toThrow(RangeError)
  })

  it("rejects an unsupported operation at runtime", () => {
    expect(() => classifySingleDigitOperation(0, 1, "division" as SingleDigitOperation))
      .toThrow(TypeError)
  })
})

describe("createSorobanMove", () => {
  it("creates earth and heaven moves with physical directions", () => {
    expect(createSorobanMove(
      { heaven: false, earth: 1 },
      { heaven: false, earth: 4 },
      "earth",
      3,
    )).toEqual({
      columnIndex: 3,
      deck: "earth",
      direction: "toward",
      beadCount: 3,
      fromDigit: 1,
      toDigit: 4,
    })
    expect(createSorobanMove(
      { heaven: false, earth: 4 },
      { heaven: true, earth: 0 },
      "earth",
      3,
    )).toEqual({
      columnIndex: 3,
      deck: "earth",
      direction: "away",
      beadCount: 4,
      fromDigit: 4,
      toDigit: 5,
    })
    expect(createSorobanMove(
      { heaven: false, earth: 4 },
      { heaven: true, earth: 0 },
      "heaven",
      3,
    )).toEqual({
      columnIndex: 3,
      deck: "heaven",
      direction: "toward",
      beadCount: 1,
      fromDigit: 4,
      toDigit: 5,
    })
    expect(createSorobanMove(
      { heaven: true, earth: 3 },
      { heaven: false, earth: 2 },
      "heaven",
      0,
    )).toEqual({
      columnIndex: 0,
      deck: "heaven",
      direction: "away",
      beadCount: 1,
      fromDigit: 8,
      toDigit: 2,
    })
  })

  it("returns null when the selected deck does not move", () => {
    expect(createSorobanMove(
      { heaven: false, earth: 2 },
      { heaven: true, earth: 2 },
      "earth",
      1,
    )).toBeNull()
    expect(createSorobanMove(
      { heaven: true, earth: 1 },
      { heaven: true, earth: 4 },
      "heaven",
      1,
    )).toBeNull()
    expect(createSorobanMove(
      { heaven: false, earth: 4 },
      { heaven: false, earth: 4 },
      "earth",
      1,
    )).toBeNull()
  })

  it("derives valid deck deltas for every digit transition", () => {
    for (let previous = 0; previous <= 9; previous += 1) {
      for (let next = 0; next <= 9; next += 1) {
        for (const deck of ["heaven", "earth"] as const) {
          const previousState = {
            heaven: previous >= 5,
            earth: previous % 5,
          }
          const nextState = {
            heaven: next >= 5,
            earth: next % 5,
          }
          const move = createSorobanMove(previousState, nextState, deck, 2)
          const previousCount = deck === "heaven" ? Number(previous >= 5) : previous % 5
          const nextCount = deck === "heaven" ? Number(next >= 5) : next % 5

          if (previousCount === nextCount) {
            expect(move).toBeNull()
            continue
          }

          expect(move).not.toBeNull()
          expect(move?.beadCount).toBe(Math.abs(nextCount - previousCount))
          expect(move?.direction).toBe(nextCount > previousCount ? "toward" : "away")
          expect(move?.columnIndex).toBe(2)
        }
      }
    }
  })

  it("validates digit and column inputs", () => {
    const zero = { heaven: false, earth: 0 }
    const one = { heaven: false, earth: 1 }

    expect(() => createSorobanMove(
      { heaven: false, earth: -1 },
      zero,
      "earth",
      0,
    )).toThrow(RangeError)
    expect(() => createSorobanMove(
      zero,
      { heaven: true, earth: 5 },
      "earth",
      0,
    )).toThrow(RangeError)
    expect(() => createSorobanMove(zero, one, "earth", -1)).toThrow(RangeError)
    expect(() => createSorobanMove(zero, one, "earth", 0.5)).toThrow(RangeError)
  })
})

describe("applySorobanMove", () => {
  it("preserves consecutive movements on different columns", () => {
    const initial = Array.from({ length: 4 }, () => ({ heaven: false, earth: 0 }))
    const firstMove: SorobanMove = {
      columnIndex: 2,
      deck: "earth",
      direction: "toward",
      beadCount: 1,
      fromDigit: 0,
      toDigit: 1,
    }
    const secondMove: SorobanMove = {
      columnIndex: 3,
      deck: "heaven",
      direction: "toward",
      beadCount: 1,
      fromDigit: 0,
      toDigit: 5,
    }

    const afterBoth = applySorobanMove(applySorobanMove(initial, firstMove), secondMove)

    expect(afterBoth[2]).toEqual({ heaven: false, earth: 1 })
    expect(afterBoth[3]).toEqual({ heaven: true, earth: 0 })
    expect(initial.every((state) => state.earth === 0 && !state.heaven)).toBe(true)
  })

  it("applies canonical deck targets and treats heaven moves as idempotent", () => {
    const state = [{ heaven: false, earth: 3 }]
    const earthMove: SorobanMove = {
      columnIndex: 0,
      deck: "earth",
      direction: "toward",
      beadCount: 1,
      fromDigit: 3,
      toDigit: 4,
    }
    const heavenMove: SorobanMove = {
      columnIndex: 0,
      deck: "heaven",
      direction: "toward",
      beadCount: 1,
      fromDigit: 4,
      toDigit: 9,
    }

    expect(applySorobanMove(state, earthMove)[0].earth).toBe(4)
    const once = applySorobanMove(state, heavenMove)
    expect(applySorobanMove(once, heavenMove)[0].heaven).toBe(true)
  })

  it("uses the latest absolute deck target for stale same-column gestures", () => {
    const state = [{ heaven: false, earth: 4 }]
    const moveToThree = createSorobanMove(
      state[0],
      { heaven: false, earth: 3 },
      "earth",
      0,
    )
    const moveToTwo = createSorobanMove(
      state[0],
      { heaven: false, earth: 2 },
      "earth",
      0,
    )

    expect(moveToThree).not.toBeNull()
    expect(moveToTwo).not.toBeNull()
    const result = applySorobanMove(
      applySorobanMove(state, moveToThree!),
      moveToTwo!,
    )

    expect(result[0]).toEqual({ heaven: false, earth: 2 })
  })

  it("rejects moves outside the controlled state", () => {
    const invalidMove: SorobanMove = {
      columnIndex: 2,
      deck: "earth",
      direction: "toward",
      beadCount: 1,
      fromDigit: 0,
      toDigit: 1,
    }

    expect(() => applySorobanMove([{ heaven: false, earth: 0 }], invalidMove))
      .toThrow(RangeError)

    expect(() => applySorobanMove([{ heaven: false, earth: 0 }], {
      ...invalidMove,
      columnIndex: 0,
      beadCount: 2,
    })).toThrow(RangeError)
  })
})

describe("appendSorobanMove", () => {
  it("groups consecutive unit keys into one accessible multi-bead movement", () => {
    const fourToThree = createSorobanMove(
      { heaven: false, earth: 4 },
      { heaven: false, earth: 3 },
      "earth",
      8,
    )!
    const threeToTwo = createSorobanMove(
      { heaven: false, earth: 3 },
      { heaven: false, earth: 2 },
      "earth",
      8,
    )!

    const history = appendSorobanMove(
      appendSorobanMove([], fourToThree),
      threeToTwo,
    )

    expect(history).toEqual([{
      columnIndex: 8,
      deck: "earth",
      direction: "away",
      beadCount: 2,
      fromDigit: 4,
      toDigit: 2,
    }])
    expect(getTechniqueProgress(history, [{
      columnIndex: 8,
      deck: "earth",
      direction: "away",
      beadCount: 2,
    }]).isComplete).toBe(true)
  })

  it("does not group movements separated by another physical action", () => {
    const earth = createSorobanMove(
      { heaven: false, earth: 2 },
      { heaven: false, earth: 1 },
      "earth",
      8,
    )!
    const heaven = createSorobanMove(
      { heaven: false, earth: 1 },
      { heaven: true, earth: 1 },
      "heaven",
      8,
    )!

    expect(appendSorobanMove([earth, heaven], earth)).toHaveLength(3)
  })

  it("groups only movements with the same action identity", () => {
    const fourToThree = createSorobanMove(
      { heaven: false, earth: 4 },
      { heaven: false, earth: 3 },
      "earth",
      8,
      41,
    )!
    const threeToTwo = createSorobanMove(
      { heaven: false, earth: 3 },
      { heaven: false, earth: 2 },
      "earth",
      8,
      41,
    )!

    expect(appendSorobanMove([fourToThree], threeToTwo)).toEqual([{
      actionId: 41,
      columnIndex: 8,
      deck: "earth",
      direction: "away",
      beadCount: 2,
      fromDigit: 4,
      toDigit: 2,
    }])
    expect(appendSorobanMove([
      fourToThree,
    ], {
      ...threeToTwo,
      actionId: 42,
    })).toHaveLength(2)
    expect(appendSorobanMove([
      fourToThree,
    ], {
      ...threeToTwo,
      actionId: undefined,
    })).toHaveLength(2)
  })
})

describe("getTechniqueProgress", () => {
  const genericEarthRequirement: SorobanMoveRequirement = {
    columnIndex: 3,
    deck: "earth",
    direction: "toward",
    beadCount: 1,
  }
  const exactEarthRequirement: SorobanMoveRequirement = {
    ...genericEarthRequirement,
    fromDigit: 0,
    toDigit: 1,
  }
  const exactMove: SorobanMove = {
    ...exactEarthRequirement,
    fromDigit: 0,
    toDigit: 1,
  }

  it("does not let one move satisfy duplicate requirements", () => {
    const progress = getTechniqueProgress(
      [exactMove],
      [genericEarthRequirement, genericEarthRequirement],
    )

    expect(progress.matchedCount).toBe(1)
    expect(progress.totalCount).toBe(2)
    expect(progress.completionRatio).toBe(0.5)
    expect(progress.isComplete).toBe(false)
    expect(progress.matches).toHaveLength(1)
    expect(progress.unmatchedRequirementIndexes).toEqual([1])
  })

  it("finds a maximum match when broad and exact requirements overlap", () => {
    const otherMove: SorobanMove = {
      ...exactMove,
      fromDigit: 1,
      toDigit: 2,
    }
    const progress = getTechniqueProgress(
      [exactMove, otherMove],
      [genericEarthRequirement, exactEarthRequirement],
    )

    expect(progress.matchedCount).toBe(2)
    expect(progress.isComplete).toBe(true)
    expect(progress.matches).toEqual([
      { moveIndex: 1, requirementIndex: 0 },
      { moveIndex: 0, requirementIndex: 1 },
    ])
    expect(progress.unmatchedRequirementIndexes).toEqual([])
  })

  it("reports extra moves while keeping correction-friendly completion by default", () => {
    const unrelatedMove: SorobanMove = {
      columnIndex: 2,
      deck: "heaven",
      direction: "away",
      beadCount: 1,
      fromDigit: 7,
      toDigit: 2,
    }
    const progress = getTechniqueProgress(
      [unrelatedMove, exactMove],
      [exactEarthRequirement],
    )

    expect(progress).toMatchObject({
      matchedCount: 1,
      totalCount: 1,
      completionRatio: 1,
      isComplete: true,
      unexpectedMoveIndexes: [0],
      unmatchedRequirementIndexes: [],
    })

    expect(getTechniqueProgress(
      [unrelatedMove, exactMove],
      [exactEarthRequirement],
      { exact: true },
    )).toMatchObject({
      matchedCount: 1,
      completionRatio: 1,
      isComplete: false,
      unexpectedMoveIndexes: [0],
      unmatchedRequirementIndexes: [],
    })
    expect(getTechniqueProgress(
      [exactMove],
      [exactEarthRequirement],
      { exact: true },
    ).isComplete).toBe(true)
  })

  it("requires a shared physical action for a simultaneous pinch", () => {
    const heaven = createSorobanMove(
      { heaven: false, earth: 0 },
      { heaven: true, earth: 0 },
      "heaven",
      8,
      21,
    )!
    const earth = createSorobanMove(
      { heaven: true, earth: 0 },
      { heaven: true, earth: 1 },
      "earth",
      8,
      21,
    )!
    const requirements: SorobanMoveRequirement[] = [
      {
        columnIndex: 8,
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "pinch-six",
      },
      {
        columnIndex: 8,
        deck: "earth",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "pinch-six",
      },
    ]

    expect(getTechniqueProgress([heaven, earth], requirements).isComplete).toBe(true)
    expect(getTechniqueProgress([
      heaven,
      { ...earth, actionId: 22 },
    ], requirements).isComplete).toBe(false)
    expect(getTechniqueProgress([
      heaven,
      { ...earth, actionId: 22 },
      { ...heaven, actionId: 23 },
      { ...earth, actionId: 23 },
    ], requirements).isComplete).toBe(true)

    expect(getTechniqueProgress([heaven], requirements, {
      activeActionIds: new Set([21]),
      exact: true,
    })).toMatchObject({
      matchedCount: 1,
      isComplete: false,
      unexpectedMoveIndexes: [],
      unmatchedRequirementIndexes: [1],
    })
    expect(getTechniqueProgress([heaven], requirements, { exact: true })).toMatchObject({
      matchedCount: 0,
      isComplete: false,
      unexpectedMoveIndexes: [0],
      unmatchedRequirementIndexes: [0, 1],
    })
  })

  it("keeps an open keyboard pinch provisional while its earth group grows", () => {
    const actionId = 24
    const heaven = createSorobanMove(
      { heaven: false, earth: 0 },
      { heaven: true, earth: 0 },
      "heaven",
      8,
      actionId,
    )!
    const firstEarth = createSorobanMove(
      { heaven: true, earth: 0 },
      { heaven: true, earth: 1 },
      "earth",
      8,
      actionId,
    )!
    const requirements: SorobanMoveRequirement[] = [
      {
        columnIndex: 8,
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "pinch-nine",
      },
      {
        columnIndex: 8,
        deck: "earth",
        direction: "toward",
        beadCount: 4,
        simultaneousGroup: "pinch-nine",
      },
    ]

    expect(getTechniqueProgress([heaven, firstEarth], requirements, {
      activeActionIds: new Set([actionId]),
      exact: true,
    })).toMatchObject({
      matchedCount: 1,
      isComplete: false,
      unexpectedMoveIndexes: [],
      unmatchedRequirementIndexes: [1],
    })
    expect(getTechniqueProgress([heaven, firstEarth], requirements, { exact: true }))
      .toMatchObject({
        matchedCount: 0,
        isComplete: false,
        unexpectedMoveIndexes: [0, 1],
      })
    expect(getTechniqueProgress([
      heaven,
      { ...firstEarth, beadCount: 4, toDigit: 9 },
    ], requirements, { exact: true }).isComplete).toBe(true)
  })

  it("requires earth beads to clear before heaven when subtracting six", () => {
    const earth = createSorobanMove(
      { heaven: true, earth: 3 },
      { heaven: true, earth: 2 },
      "earth",
      8,
      31,
    )!
    const heaven = createSorobanMove(
      { heaven: true, earth: 2 },
      { heaven: false, earth: 2 },
      "heaven",
      8,
      32,
    )!
    const requirements: SorobanMoveRequirement[] = [
      {
        columnIndex: 8,
        deck: "earth",
        direction: "away",
        beadCount: 1,
        orderedGroup: "remove-six",
        actionOrder: 1,
      },
      {
        columnIndex: 8,
        deck: "heaven",
        direction: "away",
        beadCount: 1,
        orderedGroup: "remove-six",
        actionOrder: 2,
      },
    ]

    expect(getTechniqueProgress([earth, heaven], requirements).isComplete).toBe(true)
    expect(getTechniqueProgress([heaven, earth], requirements).isComplete).toBe(false)
    expect(getTechniqueProgress([heaven, earth, heaven], requirements).isComplete).toBe(true)

    expect(getTechniqueProgress([earth], requirements, { exact: true })).toMatchObject({
      matchedCount: 1,
      isComplete: false,
      unexpectedMoveIndexes: [],
      unmatchedRequirementIndexes: [1],
    })
  })

  it("combines simultaneous phases with cross-rod physical order", () => {
    const tens = createSorobanMove(
      { heaven: false, earth: 1 },
      { heaven: false, earth: 0 },
      "earth",
      7,
      40,
    )!
    const heaven = createSorobanMove(
      { heaven: false, earth: 0 },
      { heaven: true, earth: 0 },
      "heaven",
      8,
      41,
    )!
    const earth = createSorobanMove(
      { heaven: true, earth: 0 },
      { heaven: true, earth: 1 },
      "earth",
      8,
      41,
    )!
    const requirements: SorobanMoveRequirement[] = [
      {
        columnIndex: 7,
        deck: "earth",
        direction: "away",
        beadCount: 1,
        orderedGroup: "borrow-six",
        actionOrder: 1,
      },
      {
        columnIndex: 8,
        deck: "heaven",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "borrow-six-pinch",
        orderedGroup: "borrow-six",
        actionOrder: 2,
      },
      {
        columnIndex: 8,
        deck: "earth",
        direction: "toward",
        beadCount: 1,
        simultaneousGroup: "borrow-six-pinch",
        orderedGroup: "borrow-six",
        actionOrder: 2,
      },
    ]

    expect(getTechniqueProgress([tens, earth, heaven], requirements, { exact: true })
      .isComplete).toBe(true)
    expect(getTechniqueProgress([heaven, earth, tens], requirements, { exact: true }))
      .toMatchObject({
        isComplete: false,
        unexpectedMoveIndexes: [0, 1, 2],
      })
    expect(getTechniqueProgress([tens, heaven], requirements, {
      activeActionIds: new Set([41]),
      exact: true,
    }))
      .toMatchObject({
        matchedCount: 2,
        isComplete: false,
        unexpectedMoveIndexes: [],
        unmatchedRequirementIndexes: [2],
      })
    expect(getTechniqueProgress([
      tens,
      heaven,
      { ...earth, actionId: 42 },
    ], requirements, { exact: true })).toMatchObject({
      isComplete: false,
      unexpectedMoveIndexes: [1, 2],
    })
  })

  it("treats an empty technique as complete", () => {
    expect(getTechniqueProgress([], [])).toEqual({
      matchedCount: 0,
      totalCount: 0,
      completionRatio: 1,
      isComplete: true,
      matches: [],
      unexpectedMoveIndexes: [],
      unmatchedRequirementIndexes: [],
    })
  })
})
