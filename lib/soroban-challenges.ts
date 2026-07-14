import {
  classifySingleDigitOperation,
  createSorobanMove,
  getTechniqueProgress,
  SOROBAN_TECHNIQUES,
  type SorobanMove,
  type SorobanMoveRequirement,
  type SorobanTechnique,
} from "@/lib/soroban-operations"
import { numberToSorobanStates } from "@/lib/abacus-math"

export type PracticeOperation = "addition" | "subtraction"
export type TechniqueFocus = SorobanTechnique | "mixed"

export const PRACTICE_TECHNIQUE_FOCUSES = [
  ...SOROBAN_TECHNIQUES,
  "mixed",
] as const satisfies readonly TechniqueFocus[]

export interface OperationChallenge {
  start: number
  operand: number
  result: number
  operation: PracticeOperation
  technique: SorobanTechnique
  requirements: readonly SorobanMoveRequirement[]
}

function assertMaxNumber(maxNumber: number) {
  if (!Number.isInteger(maxNumber) || maxNumber < 9 || maxNumber > 999_999_999) {
    throw new RangeError("maxNumber must be an integer from 9 to 999999999")
  }
}

function matchesFocus(technique: SorobanTechnique, focus: TechniqueFocus) {
  return focus === "mixed" || technique === focus
}

function getMovementRequirements(
  start: number,
  result: number,
): SorobanMoveRequirement[] {
  const previous = numberToSorobanStates(start)
  const next = numberToSorobanStates(result)

  const requirements: SorobanMoveRequirement[] = previous.flatMap((state, columnIndex) => {
    const columnRequirements = (["heaven", "earth"] as const)
      .map((deck) => createSorobanMove(state, next[columnIndex], deck, columnIndex))
      .filter((move): move is NonNullable<typeof move> => move !== null)
      .map(({ columnIndex: index, deck, direction, beadCount }) => ({
        columnIndex: index,
        deck,
        direction,
        beadCount,
      }))

    if (columnRequirements.length !== 2) return columnRequirements
    if (columnRequirements.every(({ direction }) => direction === "toward")) {
      return columnRequirements.map((movement) => ({
        ...movement,
        simultaneousGroup: `column-${columnIndex}-pinch`,
      }))
    }
    if (columnRequirements.every(({ direction }) => direction === "away")) {
      return columnRequirements.map((movement) => ({
        ...movement,
        actionOrder: movement.deck === "earth" ? 1 : 2,
        orderedGroup: `column-${columnIndex}-clear`,
      }))
    }
    return columnRequirements.map((movement) => ({
      ...movement,
      actionOrder: movement.direction === "toward" ? 1 : 2,
      orderedGroup: `column-${columnIndex}-exchange-five`,
    }))
  })

  const changedColumns = [...new Set(requirements.map(({ columnIndex }) => columnIndex))]
  if (changedColumns.length < 2) return requirements

  const columnsInPhysicalOrder = changedColumns.sort((left, right) => (
    result > start ? right - left : left - right
  ))
  const globalActionOrders = new Map<number, number>()
  let nextActionOrder = 0

  for (const columnIndex of columnsInPhysicalOrder) {
    const columnEntries = requirements
      .map((movement, requirementIndex) => ({ movement, requirementIndex }))
      .filter(({ movement }) => movement.columnIndex === columnIndex)
      .sort((left, right) => (
        (left.movement.actionOrder ?? 0) - (right.movement.actionOrder ?? 0)
      ))
    let previousPhaseKey: string | null = null

    for (const { movement, requirementIndex } of columnEntries) {
      const phaseKey = movement.simultaneousGroup !== undefined
        ? `simultaneous:${movement.simultaneousGroup}`
        : movement.actionOrder !== undefined
          ? `ordered:${movement.actionOrder}`
          : `single:${requirementIndex}`
      if (phaseKey !== previousPhaseKey) {
        nextActionOrder += 1
        previousPhaseKey = phaseKey
      }
      globalActionOrders.set(requirementIndex, nextActionOrder)
    }
  }

  return requirements.map((movement, requirementIndex) => ({
    ...movement,
    actionOrder: globalActionOrders.get(requirementIndex),
    orderedGroup: `operation-${start}-${result}`,
  }))
}

interface ChallengeSeed {
  startDigit: number
  operand: number
  technique: SorobanTechnique
  carry: -1 | 0 | 1
  minimumPrefix: number
  maximumPrefix: number
  disallowedPrefixRemainders: readonly number[]
}

function hasAllowedPrefix(seed: ChallengeSeed) {
  for (
    let prefix = seed.minimumPrefix;
    prefix <= Math.min(seed.maximumPrefix, seed.minimumPrefix + 10);
    prefix += 1
  ) {
    if (!seed.disallowedPrefixRemainders.includes(prefix % 10)) {
      return true
    }
  }
  return false
}

function buildChallengeSeeds(
  operation: PracticeOperation,
  focus: TechniqueFocus,
  maxNumber: number,
): readonly ChallengeSeed[] {
  const seeds: ChallengeSeed[] = []

  for (let startDigit = 0; startDigit <= 9; startDigit += 1) {
    for (let operand = 1; operand <= 9; operand += 1) {
      const classification = classifySingleDigitOperation(startDigit, operand, operation)
      if (!matchesFocus(classification.technique, focus)) continue

      const minimumPrefix = classification.carry === -1 ? 1 : 0
      const maximumPrefix = operation === "addition"
        ? Math.floor((maxNumber - startDigit - operand) / 10)
        : Math.floor((maxNumber - startDigit) / 10)
      const disallowedPrefixRemainders = focus === "mixed" || classification.carry === 0
        ? []
        : classification.carry === 1 ? [4, 9] : [0, 5]
      const seed: ChallengeSeed = {
        startDigit,
        operand,
        technique: classification.technique,
        carry: classification.carry,
        minimumPrefix,
        maximumPrefix,
        disallowedPrefixRemainders,
      }

      if (maximumPrefix >= minimumPrefix && hasAllowedPrefix(seed)) seeds.push(seed)
    }
  }

  if (seeds.length === 0) {
    throw new RangeError(`No ${focus} ${operation} challenges fit within 0–${maxNumber}`)
  }
  return seeds
}

function normalizedRandom(random: () => number) {
  const sample = random()
  if (!Number.isFinite(sample)) throw new RangeError("random source must return a finite number")
  return Math.max(0, Math.min(0.999999999, sample))
}

function choosePrefix(seed: ChallengeSeed, random: () => number) {
  const prefixCount = seed.maximumPrefix - seed.minimumPrefix + 1
  const prefix = seed.minimumPrefix + Math.floor(normalizedRandom(random) * prefixCount)

  if (!seed.disallowedPrefixRemainders.includes(prefix % 10)) {
    return prefix
  }

  for (let offset = 1; offset <= 10; offset += 1) {
    const higher = prefix + offset
    if (
      higher <= seed.maximumPrefix
      && !seed.disallowedPrefixRemainders.includes(higher % 10)
    ) {
      return higher
    }

    const lower = prefix - offset
    if (
      lower >= seed.minimumPrefix
      && !seed.disallowedPrefixRemainders.includes(lower % 10)
    ) {
      return lower
    }
  }
  throw new RangeError("Could not choose a non-cascading prefix")
}

export function generateOperationChallenge(
  operation: PracticeOperation,
  focus: TechniqueFocus,
  maxNumber: number,
  random: () => number = Math.random,
): OperationChallenge {
  assertMaxNumber(maxNumber)
  if (operation !== "addition" && operation !== "subtraction") {
    throw new TypeError('operation must be either "addition" or "subtraction"')
  }
  if (!PRACTICE_TECHNIQUE_FOCUSES.includes(focus)) {
    throw new TypeError("Unsupported technique focus")
  }

  const seeds = buildChallengeSeeds(operation, focus, maxNumber)
  const seed = seeds[Math.floor(normalizedRandom(random) * seeds.length)]
  const prefix = choosePrefix(seed, random)
  const start = (prefix * 10) + seed.startDigit
  const result = operation === "addition" ? start + seed.operand : start - seed.operand

  return {
    start,
    operand: seed.operand,
    result,
    operation,
    technique: seed.technique,
    requirements: getMovementRequirements(start, result),
  }
}

export function describeTechnique(challenge: OperationChallenge): string {
  const sign = challenge.operation === "addition" ? "+" : "−"

  if (challenge.technique === "direct") return `${sign}${challenge.operand} directly`
  if (challenge.technique === "five-complement") {
    const friend = 5 - challenge.operand
    return challenge.operation === "addition"
      ? `+5 − ${friend}`
      : `+${friend} − 5`
  }

  const friend = 10 - challenge.operand
  const tenExchange = challenge.operation === "addition"
    ? `−${friend} + 10`
    : `−10 + ${friend}`
  if (challenge.technique !== "combined-complement") return tenExchange

  const friendOfFive = 5 - friend
  return challenge.operation === "addition"
    ? `+${friendOfFive} − 5 + 10`
    : `−10 + 5 − ${friendOfFive}`
}

export function isOperationChallengeComplete(
  currentNumber: number,
  challenge: OperationChallenge,
  moves: readonly SorobanMove[],
): boolean {
  return currentNumber === challenge.result
    && getTechniqueProgress(moves, challenge.requirements, { exact: true }).isComplete
}
