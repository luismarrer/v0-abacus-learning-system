import { type SorobanState } from "@/components/abacus"
import { type BinaryState } from "@/components/binary-abacus"

// Calculate column value from soroban state (heaven = 5, each earth = 1)
export function getColumnValue(state: SorobanState): number {
  return (state.heaven ? 5 : 0) + state.earth
}

// Calculate total number from all column states
export function calculateTotal(states: SorobanState[]): number {
  const multipliers = [1000, 100, 10, 1]
  return states.reduce((total, state, index) => {
    return total + getColumnValue(state) * multipliers[index]
  }, 0)
}

// Convert a number to soroban column states
export function numberToSorobanStates(num: number): SorobanState[] {
  const digits = [
    Math.floor(num / 1000) % 10,
    Math.floor(num / 100) % 10,
    Math.floor(num / 10) % 10,
    num % 10,
  ]
  
  return digits.map(digit => ({
    heaven: digit >= 5,
    earth: digit >= 5 ? digit - 5 : digit,
  }))
}

// Calculate total number from binary bits
export function calculateBinaryTotal(bits: BinaryState): number {
  return bits.reduce((acc, bit, index) => {
    const power = bits.length - 1 - index
    return acc + (bit ? Math.pow(2, power) : 0)
  }, 0)
}

// Convert a number to binary state
export function numberToBinaryState(num: number): BinaryState {
  return Array(8).fill(false).map((_, i) => {
    const power = 7 - i
    return ((num >> power) & 1) === 1
  }) as BinaryState
}
