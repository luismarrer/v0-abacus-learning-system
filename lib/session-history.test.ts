import { afterEach, describe, expect, it, vi } from "vitest"
import {
  appendSessionHistory,
  clearSessionHistory,
  parseSessionHistory,
  readSessionHistory,
} from "./session-history"

const validSession = {
  id: "session-1",
  timestamp: 1000,
  mode: "Soroban (Represent)",
  correctCount: 3,
  totalCount: 4,
  averageTimeMs: 1200,
  bestTimeMs: 900,
}

describe("session history validation", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("accepts well-formed sessions", () => {
    expect(parseSessionHistory([validSession])).toEqual([validSession])
  })

  it("rejects corrupted storage values", () => {
    expect(parseSessionHistory(null)).toEqual([])
    expect(parseSessionHistory({ sessions: [] })).toEqual([])
    expect(parseSessionHistory([{ ...validSession, totalCount: 0 }])).toEqual([])
    expect(parseSessionHistory([{ ...validSession, correctCount: 5 }])).toEqual([])
  })

  it("fails safely when browser storage is unavailable", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => { throw new Error("blocked") },
      setItem: () => { throw new Error("blocked") },
      removeItem: () => { throw new Error("blocked") },
    })

    expect(readSessionHistory()).toEqual([])
    expect(appendSessionHistory(validSession)).toBe(false)
    expect(clearSessionHistory()).toBe(false)
  })
})
