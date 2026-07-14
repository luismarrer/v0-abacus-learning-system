export type SorobanDeck = "heaven" | "earth"
export type SorobanDirection = "toward" | "away"

export interface SorobanDigitState {
  readonly heaven: boolean
  readonly earth: number
}

export interface SorobanMove {
  readonly actionId?: number
  readonly columnIndex: number
  readonly deck: SorobanDeck
  readonly direction: SorobanDirection
  readonly beadCount: number
  readonly fromDigit: number
  readonly toDigit: number
}

export interface SorobanMoveRequirement {
  readonly actionOrder?: number
  readonly columnIndex: number
  readonly deck: SorobanDeck
  readonly direction: SorobanDirection
  readonly beadCount: number
  readonly fromDigit?: number
  readonly orderedGroup?: string
  readonly simultaneousGroup?: string
  readonly toDigit?: number
}

export interface SorobanMoveMatch {
  readonly moveIndex: number
  readonly requirementIndex: number
}

export interface TechniqueProgress {
  readonly matchedCount: number
  readonly totalCount: number
  readonly completionRatio: number
  readonly isComplete: boolean
  readonly matches: readonly SorobanMoveMatch[]
  readonly unexpectedMoveIndexes: readonly number[]
  readonly unmatchedRequirementIndexes: readonly number[]
}

export interface TechniqueProgressOptions {
  readonly activeActionIds?: ReadonlySet<number>
  readonly exact?: boolean
}

export type SingleDigitOperation = "addition" | "subtraction"

export const SOROBAN_TECHNIQUES = [
  "direct",
  "five-complement",
  "ten-complement",
  "combined-complement",
] as const

export type SorobanTechnique = (typeof SOROBAN_TECHNIQUES)[number]

export interface SingleDigitOperationClassification {
  readonly start: number
  readonly operand: number
  readonly operation: SingleDigitOperation
  readonly technique: SorobanTechnique
  readonly resultDigit: number
  readonly carry: -1 | 0 | 1
}

function assertMove(move: SorobanMove): void {
  if (move.actionId !== undefined && (!Number.isInteger(move.actionId) || move.actionId < 1)) {
    throw new RangeError("actionId must be a positive integer when provided")
  }
  assertColumnIndex(move.columnIndex)
  if (move.deck !== "heaven" && move.deck !== "earth") {
    throw new TypeError('deck must be either "heaven" or "earth"')
  }
  if (move.direction !== "toward" && move.direction !== "away") {
    throw new TypeError('direction must be either "toward" or "away"')
  }
  if (!Number.isInteger(move.beadCount) || move.beadCount < 1 || move.beadCount > 4) {
    throw new RangeError("beadCount must be an integer from 1 to 4")
  }
  assertDigit(move.fromDigit, "fromDigit")
  assertDigit(move.toDigit, "toDigit")

  const fromCount = move.deck === "heaven"
    ? Number(move.fromDigit >= 5)
    : move.fromDigit % 5
  const toCount = move.deck === "heaven"
    ? Number(move.toDigit >= 5)
    : move.toDigit % 5
  const delta = toCount - fromCount
  const expectedDirection = delta > 0 ? "toward" : "away"
  if (delta === 0 || Math.abs(delta) !== move.beadCount || move.direction !== expectedDirection) {
    throw new RangeError("Move metadata must describe one consistent deck transition")
  }
}

let nextActionId = 1

export function createSorobanActionId(): number {
  const actionId = nextActionId
  nextActionId = nextActionId === Number.MAX_SAFE_INTEGER ? 1 : nextActionId + 1
  return actionId
}

function assertDigit(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0 || value > 9) {
    throw new RangeError(`${name} must be an integer from 0 to 9`)
  }
}

function assertOperand(value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > 9) {
    throw new RangeError("operand must be an integer from 1 to 9")
  }
}

function assertColumnIndex(value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError("columnIndex must be a non-negative integer")
  }
}

function assertSorobanState(state: SorobanDigitState, name: string): void {
  if (
    typeof state !== "object"
    || state === null
    || typeof state.heaven !== "boolean"
    || !Number.isInteger(state.earth)
    || state.earth < 0
    || state.earth > 4
  ) {
    throw new RangeError(
      `${name} must contain a boolean heaven bead and an earth count from 0 to 4`,
    )
  }
}

function stateToDigit(state: SorobanDigitState): number {
  return (state.heaven ? 5 : 0) + state.earth
}

function getDeckBeadCount(state: SorobanDigitState, deck: SorobanDeck): number {
  return deck === "heaven" ? Number(state.heaven) : state.earth
}

/**
 * Describes the physical movement on one deck while a column changes digits.
 * A null result means that the selected deck does not move in this transition.
 */
export function createSorobanMove(
  previous: SorobanDigitState,
  next: SorobanDigitState,
  deck: SorobanDeck,
  columnIndex: number,
  actionId?: number,
): SorobanMove | null {
  assertSorobanState(previous, "previous")
  assertSorobanState(next, "next")
  assertColumnIndex(columnIndex)
  if (actionId !== undefined && (!Number.isInteger(actionId) || actionId < 1)) {
    throw new RangeError("actionId must be a positive integer when provided")
  }

  if (deck !== "heaven" && deck !== "earth") {
    throw new TypeError('deck must be either "heaven" or "earth"')
  }

  const previousCount = getDeckBeadCount(previous, deck)
  const nextCount = getDeckBeadCount(next, deck)

  if (previousCount === nextCount) {
    return null
  }

  return {
    ...(actionId === undefined ? {} : { actionId }),
    columnIndex,
    deck,
    direction: nextCount > previousCount ? "toward" : "away",
    beadCount: Math.abs(nextCount - previousCount),
    fromDigit: stateToDigit(previous),
    toDigit: stateToDigit(next),
  }
}

/**
 * Applies a semantic bead movement to the latest controlled state. Using the
 * latest array prevents near-simultaneous movements on separate rods from
 * overwriting one another.
 */
export function applySorobanMove(
  states: readonly SorobanDigitState[],
  move: SorobanMove,
): SorobanDigitState[] {
  assertMove(move)
  if (move.columnIndex >= states.length) {
    throw new RangeError("columnIndex is outside the soroban state")
  }
  states.forEach((state, index) => assertSorobanState(state, `states[${index}]`))

  return states.map((state, index) => {
    if (index !== move.columnIndex) return state
    const targetState = {
      heaven: move.toDigit >= 5,
      earth: move.toDigit % 5,
    }
    if (move.deck === "heaven") {
      return { ...state, heaven: targetState.heaven }
    }

    return { ...state, earth: targetState.earth }
  })
}

/**
 * Keeps a compact semantic history. Consecutive movements on the same deck
 * are one grouped physical action, which also gives keyboard users an
 * equivalent for sliding several earth beads together.
 */
export function appendSorobanMove(
  moves: readonly SorobanMove[],
  move: SorobanMove,
  maximumLength = 24,
): SorobanMove[] {
  assertMove(move)
  if (!Number.isInteger(maximumLength) || maximumLength < 1) {
    throw new RangeError("maximumLength must be a positive integer")
  }

  const lastMove = moves.at(-1)
  const canGroup = lastMove
    && lastMove.columnIndex === move.columnIndex
    && lastMove.deck === move.deck
    && lastMove.direction === move.direction
    && lastMove.actionId === move.actionId
    && lastMove.toDigit === move.fromDigit
    && lastMove.beadCount + move.beadCount <= 4

  const nextMoves = canGroup
    ? [
        ...moves.slice(0, -1),
        {
          ...lastMove,
          beadCount: lastMove.beadCount + move.beadCount,
          toDigit: move.toDigit,
        },
      ]
    : [...moves, move]

  return nextMoves.slice(-maximumLength)
}

function moveMatchesRequirement(
  move: SorobanMove,
  requirement: SorobanMoveRequirement,
): boolean {
  return move.columnIndex === requirement.columnIndex
    && move.deck === requirement.deck
    && move.direction === requirement.direction
    && move.beadCount === requirement.beadCount
    && (requirement.fromDigit === undefined || move.fromDigit === requirement.fromDigit)
    && (requirement.toDigit === undefined || move.toDigit === requirement.toDigit)
}

function moveCanProgressRequirement(
  move: SorobanMove,
  requirement: SorobanMoveRequirement,
): boolean {
  return move.columnIndex === requirement.columnIndex
    && move.deck === requirement.deck
    && move.direction === requirement.direction
    && move.beadCount < requirement.beadCount
    && (requirement.fromDigit === undefined || move.fromDigit === requirement.fromDigit)
}

/**
 * Finds a maximum one-to-one match between observed moves and requirements.
 * Requirements may overlap, but each observed move can advance at most one of
 * them. An incomplete simultaneous group is provisional only while its shared
 * action remains active. Extra moves are reported, but only prevent completion
 * in exact mode.
 */
export function getTechniqueProgress(
  moves: readonly SorobanMove[],
  requirements: readonly SorobanMoveRequirement[],
  options: TechniqueProgressOptions = {},
): TechniqueProgress {
  const moveToRequirement = Array<number>(moves.length).fill(-1)
  const isConstrained = (requirement: SorobanMoveRequirement) => (
    requirement.simultaneousGroup !== undefined || requirement.orderedGroup !== undefined
  )

  const assignRequirement = (
    requirementIndex: number,
    visitedMoves: Set<number>,
  ): boolean => {
    for (let moveIndex = 0; moveIndex < moves.length; moveIndex += 1) {
      if (
        visitedMoves.has(moveIndex)
        || !moveMatchesRequirement(moves[moveIndex], requirements[requirementIndex])
      ) {
        continue
      }

      visitedMoves.add(moveIndex)
      const displacedRequirement = moveToRequirement[moveIndex]

      if (
        displacedRequirement === -1
        || assignRequirement(displacedRequirement, visitedMoves)
      ) {
        moveToRequirement[moveIndex] = requirementIndex
        return true
      }
    }

    return false
  }

  for (let requirementIndex = 0; requirementIndex < requirements.length; requirementIndex += 1) {
    if (isConstrained(requirements[requirementIndex])) continue
    assignRequirement(requirementIndex, new Set<number>())
  }

  const matches: SorobanMoveMatch[] = moveToRequirement
    .map((requirementIndex, moveIndex) => ({ moveIndex, requirementIndex }))
    .filter((match) => match.requirementIndex !== -1)
  const usedMoveIndexes = new Set(matches.map((match) => match.moveIndex))

  const simultaneousGroups = new Map<string, Array<{
    requirement: SorobanMoveRequirement
    requirementIndex: number
  }>>()
  requirements.forEach((requirement, requirementIndex) => {
    if (requirement.simultaneousGroup === undefined) return
    const group = simultaneousGroups.get(requirement.simultaneousGroup) ?? []
    group.push({ requirement, requirementIndex })
    simultaneousGroups.set(requirement.simultaneousGroup, group)
  })
  for (const groupRequirements of simultaneousGroups.values()) {
    const actionIds = [...new Set(moves.flatMap((move) => (
      move.actionId === undefined ? [] : [move.actionId]
    )))]
    let bestGroupMatches: SorobanMoveMatch[] = []

    for (const actionId of actionIds) {
      const localMoveToRequirement = Array<number>(moves.length).fill(-1)
      const assignGroupedRequirement = (
        requirementIndex: number,
        visitedMoves: Set<number>,
      ): boolean => {
        for (let moveIndex = 0; moveIndex < moves.length; moveIndex += 1) {
          if (
            visitedMoves.has(moveIndex)
            || usedMoveIndexes.has(moveIndex)
            || moves[moveIndex].actionId !== actionId
            || !moveMatchesRequirement(moves[moveIndex], requirements[requirementIndex])
          ) {
            continue
          }

          visitedMoves.add(moveIndex)
          const displacedRequirement = localMoveToRequirement[moveIndex]
          if (
            displacedRequirement === -1
            || assignGroupedRequirement(displacedRequirement, visitedMoves)
          ) {
            localMoveToRequirement[moveIndex] = requirementIndex
            return true
          }
        }
        return false
      }

      groupRequirements.forEach(({ requirementIndex }) => {
        assignGroupedRequirement(requirementIndex, new Set<number>())
      })

      const groupMatches = localMoveToRequirement
        .map((requirementIndex, moveIndex) => ({ moveIndex, requirementIndex }))
        .filter((match) => match.requirementIndex !== -1)
      const actionIsComplete = groupMatches.length === groupRequirements.length
      const actionIsOpen = options.activeActionIds?.has(actionId) ?? false
      if (
        (actionIsComplete || actionIsOpen)
        && groupMatches.length > bestGroupMatches.length
      ) {
        bestGroupMatches = groupMatches
      }
      if (groupMatches.length === groupRequirements.length) break
    }

    matches.push(...bestGroupMatches)
    bestGroupMatches.forEach((match) => usedMoveIndexes.add(match.moveIndex))
  }

  const orderedGroups = new Map<string, Array<{
    requirement: SorobanMoveRequirement
    requirementIndex: number
  }>>()
  requirements.forEach((requirement, requirementIndex) => {
    if (requirement.orderedGroup === undefined) return
    const group = orderedGroups.get(requirement.orderedGroup) ?? []
    group.push({ requirement, requirementIndex })
    orderedGroups.set(requirement.orderedGroup, group)
  })
  for (const groupRequirements of orderedGroups.values()) {
    const orderedRequirements = [...groupRequirements].sort(
      (left, right) => (left.requirement.actionOrder ?? 0) - (right.requirement.actionOrder ?? 0),
    )
    const phases = orderedRequirements.reduce<Array<typeof orderedRequirements>>(
      (groups, entry) => {
        const previous = groups.at(-1)
        const previousOrder = previous?.[0]?.requirement.actionOrder ?? 0
        const currentOrder = entry.requirement.actionOrder ?? 0
        if (!previous || previousOrder !== currentOrder) groups.push([entry])
        else previous.push(entry)
        return groups
      },
      [],
    )
    const newGroupMatches: SorobanMoveMatch[] = []
    const locallyUsedMoveIndexes = new Set<number>()
    let previousPhaseMoveIndex = -1
    let invalidExistingOrder = false
    for (let phaseIndex = 0; phaseIndex < phases.length; phaseIndex += 1) {
      const phase = phases[phaseIndex]
      const phaseMatches: SorobanMoveMatch[] = []
      let phaseComplete = true

      for (const { requirementIndex } of phase) {
        const existingMatch = matches.find((match) => (
          match.requirementIndex === requirementIndex
        ))
        if (existingMatch) {
          if (existingMatch.moveIndex <= previousPhaseMoveIndex) {
            invalidExistingOrder = true
            break
          }
          phaseMatches.push(existingMatch)
          continue
        }

        if (requirements[requirementIndex].simultaneousGroup !== undefined) {
          phaseComplete = false
          break
        }

        const moveIndex = moves.findIndex((move, index) => (
          index > previousPhaseMoveIndex
          && !usedMoveIndexes.has(index)
          && !locallyUsedMoveIndexes.has(index)
          && moveMatchesRequirement(move, requirements[requirementIndex])
        ))
        if (moveIndex === -1) {
          phaseComplete = false
          break
        }
        const match = { moveIndex, requirementIndex }
        newGroupMatches.push(match)
        phaseMatches.push(match)
        locallyUsedMoveIndexes.add(moveIndex)
      }

      if (invalidExistingOrder) break
      if (!phaseComplete) {
        const laterRequirementIndexes = new Set(
          phases.slice(phaseIndex + 1).flatMap((laterPhase) => (
            laterPhase.map(({ requirementIndex }) => requirementIndex)
          )),
        )
        if (matches.some((match) => laterRequirementIndexes.has(match.requirementIndex))) {
          invalidExistingOrder = true
        }
        break
      }
      previousPhaseMoveIndex = Math.max(...phaseMatches.map(({ moveIndex }) => moveIndex))
    }
    if (invalidExistingOrder) {
      const groupRequirementIndexes = new Set(
        orderedRequirements.map(({ requirementIndex }) => requirementIndex),
      )
      for (let index = matches.length - 1; index >= 0; index -= 1) {
        if (!groupRequirementIndexes.has(matches[index].requirementIndex)) continue
        usedMoveIndexes.delete(matches[index].moveIndex)
        matches.splice(index, 1)
      }
      continue
    }
    matches.push(...newGroupMatches)
    newGroupMatches.forEach((match) => usedMoveIndexes.add(match.moveIndex))
  }

  matches.sort((left, right) => left.requirementIndex - right.requirementIndex)

  const matchedRequirementIndexes = new Set(
    matches.map((match) => match.requirementIndex),
  )
  const unmatchedRequirementIndexes = requirements
    .map((_, index) => index)
    .filter((index) => !matchedRequirementIndexes.has(index))
  const matchedMoveIndexes = new Set(matches.map((match) => match.moveIndex))
  const provisionalMoveIndexes = new Set<number>()
  if (options.activeActionIds) {
    for (const requirementIndex of unmatchedRequirementIndexes) {
      const requirement = requirements[requirementIndex]
      if (requirement.simultaneousGroup === undefined) continue

      const moveIndex = moves.findIndex((move, index) => (
        !matchedMoveIndexes.has(index)
        && !provisionalMoveIndexes.has(index)
        && move.actionId !== undefined
        && options.activeActionIds?.has(move.actionId)
        && moveCanProgressRequirement(move, requirement)
      ))
      if (moveIndex !== -1) provisionalMoveIndexes.add(moveIndex)
    }
  }
  const unexpectedMoveIndexes = moves
    .map((_, index) => index)
    .filter((index) => (
      !matchedMoveIndexes.has(index) && !provisionalMoveIndexes.has(index)
    ))
  const matchedCount = matches.length
  const totalCount = requirements.length
  const allRequirementsMatched = matchedCount === totalCount

  return {
    matchedCount,
    totalCount,
    completionRatio: totalCount === 0 ? 1 : matchedCount / totalCount,
    isComplete: allRequirementsMatched
      && (!options.exact || unexpectedMoveIndexes.length === 0),
    matches,
    unexpectedMoveIndexes,
    unmatchedRequirementIndexes,
  }
}

function canAddDirectly(start: number, amount: number): boolean {
  const needsHeavenBead = amount >= 5
  const earthBeadsNeeded = amount % 5

  return (!needsHeavenBead || start < 5)
    && (start % 5) + earthBeadsNeeded <= 4
}

function canSubtractDirectly(start: number, amount: number): boolean {
  const needsHeavenBead = amount >= 5
  const earthBeadsNeeded = amount % 5

  return (!needsHeavenBead || start >= 5)
    && start % 5 >= earthBeadsNeeded
}

/**
 * Classifies the standard one-column soroban technique for a single-digit
 * operation. Carry is 1 for an addition carry and -1 for a subtraction borrow.
 */
export function classifySingleDigitOperation(
  start: number,
  operand: number,
  operation: SingleDigitOperation,
): SingleDigitOperationClassification {
  assertDigit(start, "start")
  assertOperand(operand)

  if (operation !== "addition" && operation !== "subtraction") {
    throw new TypeError('operation must be either "addition" or "subtraction"')
  }

  if (operation === "addition") {
    const sum = start + operand

    if (sum < 10) {
      return {
        start,
        operand,
        operation,
        technique: canAddDirectly(start, operand) ? "direct" : "five-complement",
        resultDigit: sum,
        carry: 0,
      }
    }

    const tenComplement = 10 - operand

    return {
      start,
      operand,
      operation,
      technique: canSubtractDirectly(start, tenComplement)
        ? "ten-complement"
        : "combined-complement",
      resultDigit: sum - 10,
      carry: 1,
    }
  }

  const difference = start - operand

  if (difference >= 0) {
    return {
      start,
      operand,
      operation,
      technique: canSubtractDirectly(start, operand) ? "direct" : "five-complement",
      resultDigit: difference,
      carry: 0,
    }
  }

  const tenComplement = 10 - operand

  return {
    start,
    operand,
    operation,
    technique: canAddDirectly(start, tenComplement)
      ? "ten-complement"
      : "combined-complement",
    resultDigit: difference + 10,
    carry: -1,
  }
}
