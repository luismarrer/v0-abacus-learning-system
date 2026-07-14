import { type SorobanState } from "@/components/abacus"
import { type BinaryState } from "@/components/binary-abacus"

export const SOROBAN_COLUMN_COUNT = 9
export const SOROBAN_MAX_VALUE = 999_999_999
export const BINARY_BIT_COUNT = 8
export const BINARY_MAX_VALUE = 255

function assertIntegerInRange(value: number, min: number, max: number, label: string) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be an integer from ${min} to ${max}`)
  }
}

function assertSorobanState(state: SorobanState, index: number) {
  if (typeof state.heaven !== "boolean" || !Number.isInteger(state.earth) || state.earth < 0 || state.earth > 4) {
    throw new RangeError(`Invalid soroban state at column ${index}`)
  }
}

// Calculate column value from soroban state (heaven = 5, each earth = 1)
export function getColumnValue(state: SorobanState): number {
  assertSorobanState(state, 0)
  return (state.heaven ? 5 : 0) + state.earth
}

// Calculate total number from all column states
export function calculateTotal(states: SorobanState[]): number {
  if (states.length < 1 || states.length > SOROBAN_COLUMN_COUNT) {
    throw new RangeError(`Soroban state must contain 1 to ${SOROBAN_COLUMN_COUNT} columns`)
  }

  return states.reduce((total, state, index) => {
    assertSorobanState(state, index)
    const power = states.length - 1 - index
    return total + ((state.heaven ? 5 : 0) + state.earth) * (10 ** power)
  }, 0)
}

// Convert a number to soroban column states
export function numberToSorobanStates(
  num: number,
  columnCount = SOROBAN_COLUMN_COUNT,
): SorobanState[] {
  assertIntegerInRange(columnCount, 1, SOROBAN_COLUMN_COUNT, "Column count")
  assertIntegerInRange(num, 0, (10 ** columnCount) - 1, "Soroban number")

  const digits = Array.from({ length: columnCount }, (_, index) => {
    const power = columnCount - 1 - index
    return Math.floor(num / (10 ** power)) % 10
  })

  return digits.map(digit => ({
    heaven: digit >= 5,
    earth: digit >= 5 ? digit - 5 : digit,
  }))
}

// Calculate total number from binary bits
export function calculateBinaryTotal(bits: BinaryState): number {
  if (bits.length !== BINARY_BIT_COUNT || bits.some((bit) => typeof bit !== "boolean")) {
    throw new RangeError(`Binary state must contain exactly ${BINARY_BIT_COUNT} boolean values`)
  }

  return bits.reduce((acc, bit, index) => {
    const power = bits.length - 1 - index
    return acc + (bit ? Math.pow(2, power) : 0)
  }, 0)
}

// Convert a number to binary state
export function numberToBinaryState(num: number): BinaryState {
  assertIntegerInRange(num, 0, BINARY_MAX_VALUE, "Binary number")

  return Array(BINARY_BIT_COUNT).fill(false).map((_, i) => {
    const power = BINARY_BIT_COUNT - 1 - i
    return ((num >> power) & 1) === 1
  }) as BinaryState
}
