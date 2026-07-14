import { z } from "zod"

const STORAGE_KEY = "soroban-learning-stats-v1"
const MAX_SESSIONS = 100

const sessionLogSchema = z.object({
  id: z.string().min(1),
  timestamp: z.number().finite().nonnegative(),
  mode: z.string().min(1),
  correctCount: z.number().int().nonnegative(),
  totalCount: z.number().int().positive(),
  averageTimeMs: z.number().finite().nonnegative(),
  bestTimeMs: z.number().finite().nonnegative(),
}).refine((session) => session.correctCount <= session.totalCount, {
  message: "Correct answers cannot exceed total attempts",
})

const sessionHistorySchema = z.array(sessionLogSchema)

export type SessionLog = z.infer<typeof sessionLogSchema>

function getBrowserStorage(): Storage {
  return typeof window === "undefined" ? globalThis.localStorage : window.localStorage
}

export function parseSessionHistory(value: unknown): SessionLog[] {
  const result = sessionHistorySchema.safeParse(value)
  return result.success ? result.data : []
}

export function readSessionHistory(): SessionLog[] {
  try {
    const stored = getBrowserStorage().getItem(STORAGE_KEY)
    return stored ? parseSessionHistory(JSON.parse(stored)) : []
  } catch {
    return []
  }
}

export function appendSessionHistory(session: SessionLog): boolean {
  try {
    const history = [session, ...readSessionHistory()].slice(0, MAX_SESSIONS)
    getBrowserStorage().setItem(STORAGE_KEY, JSON.stringify(history))
    return true
  } catch {
    return false
  }
}

export function clearSessionHistory(): boolean {
  try {
    getBrowserStorage().removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
