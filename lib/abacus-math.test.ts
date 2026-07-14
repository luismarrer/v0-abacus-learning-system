import { describe, it, expect } from "vitest"
import {
  getColumnValue,
  calculateTotal,
  numberToSorobanStates,
  calculateBinaryTotal,
  numberToBinaryState
} from "./abacus-math"

describe("Soroban Abacus Calculations", () => {
  it("round-trips every four-digit learning value", () => {
    for (let value = 0; value <= 9999; value += 1) {
      expect(calculateTotal(numberToSorobanStates(value))).toBe(value)
    }
  })

  it("round-trips representative values across all nine rods", () => {
    for (const value of [0, 1, 10_000, 12_345_678, 999_999_999]) {
      expect(calculateTotal(numberToSorobanStates(value))).toBe(value)
    }
  })

  it("should calculate column value correctly", () => {
    expect(getColumnValue({ heaven: false, earth: 0 })).toBe(0)
    expect(getColumnValue({ heaven: true, earth: 0 })).toBe(5)
    expect(getColumnValue({ heaven: false, earth: 3 })).toBe(3)
    expect(getColumnValue({ heaven: true, earth: 4 })).toBe(9)
  })

  it("should calculate total value correctly from column states", () => {
    // 0000 -> 0
    const zeroStates = [
      { heaven: false, earth: 0 },
      { heaven: false, earth: 0 },
      { heaven: false, earth: 0 },
      { heaven: false, earth: 0 }
    ]
    expect(calculateTotal(zeroStates)).toBe(0)

    // 1234 -> 1234
    const normalStates = [
      { heaven: false, earth: 1 },
      { heaven: false, earth: 2 },
      { heaven: false, earth: 3 },
      { heaven: false, earth: 4 }
    ]
    expect(calculateTotal(normalStates)).toBe(1234)

    // 9999 -> 9999
    const maxStates = [
      { heaven: true, earth: 4 },
      { heaven: true, earth: 4 },
      { heaven: true, earth: 4 },
      { heaven: true, earth: 4 }
    ]
    expect(calculateTotal(maxStates)).toBe(9999)
  })

  it("should convert numbers to Soroban states correctly", () => {
    const states1234 = numberToSorobanStates(1234, 4)
    expect(states1234[0]).toEqual({ heaven: false, earth: 1 })
    expect(states1234[1]).toEqual({ heaven: false, earth: 2 })
    expect(states1234[2]).toEqual({ heaven: false, earth: 3 })
    expect(states1234[3]).toEqual({ heaven: false, earth: 4 })

    const states907 = numberToSorobanStates(907, 4) // 0907
    expect(states907[0]).toEqual({ heaven: false, earth: 0 })
    expect(states907[1]).toEqual({ heaven: true, earth: 4 })
    expect(states907[2]).toEqual({ heaven: false, earth: 0 })
    expect(states907[3]).toEqual({ heaven: true, earth: 2 })
  })

  it("rejects invalid numbers, column counts, and bead states", () => {
    expect(() => numberToSorobanStates(-1)).toThrow(RangeError)
    expect(() => numberToSorobanStates(1.5)).toThrow(RangeError)
    expect(() => numberToSorobanStates(10_000, 4)).toThrow(RangeError)
    expect(() => numberToSorobanStates(0, 0)).toThrow(RangeError)
    expect(() => calculateTotal([{ heaven: false, earth: 5 }])).toThrow(RangeError)
    expect(() => calculateTotal([])).toThrow(RangeError)
  })
})

describe("Binary Abacus Calculations", () => {
  it("round-trips every supported eight-bit value", () => {
    for (let value = 0; value <= 255; value += 1) {
      expect(calculateBinaryTotal(numberToBinaryState(value))).toBe(value)
    }
  })

  it("should calculate binary values correctly", () => {
    const zeroBits = [false, false, false, false, false, false, false, false]
    expect(calculateBinaryTotal(zeroBits)).toBe(0)

    // 2^7 + 2^4 = 128 + 16 = 144
    const bits144 = [true, false, false, true, false, false, false, false]
    expect(calculateBinaryTotal(bits144)).toBe(144)

    const allOnBits = [true, true, true, true, true, true, true, true]
    expect(calculateBinaryTotal(allOnBits)).toBe(255)
  })

  it("should convert numbers to binary states correctly", () => {
    expect(numberToBinaryState(0)).toEqual([false, false, false, false, false, false, false, false])
    // 10 = 8 + 2
    expect(numberToBinaryState(10)).toEqual([false, false, false, false, true, false, true, false])
    expect(numberToBinaryState(255)).toEqual([true, true, true, true, true, true, true, true])
  })


  it("rejects invalid binary numbers and states", () => {
    expect(() => numberToBinaryState(-1)).toThrow(RangeError)
    expect(() => numberToBinaryState(256)).toThrow(RangeError)
    expect(() => numberToBinaryState(1.5)).toThrow(RangeError)
    expect(() => calculateBinaryTotal([true, false] as never)).toThrow(RangeError)
  })
})
