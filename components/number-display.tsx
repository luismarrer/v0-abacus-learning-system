"use client"

import { cn } from "@/lib/utils"

interface NumberDisplayProps {
  number: number
  showExpanded?: boolean
  isCorrect?: boolean | null
  className?: string
}

export function NumberDisplay({ number, showExpanded = true, isCorrect = null, className }: NumberDisplayProps) {
  const expandedParts = String(number).split("").flatMap((digit, index, digits) => {
    const value = Number(digit) * (10 ** (digits.length - 1 - index))
    return value === 0 ? [] : [value.toLocaleString()]
  })

  const expandedForm = expandedParts.length > 0 ? expandedParts.join(" + ") : "0"

  return (
    <div
      className={cn("number-readout", className)}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="number-readout-label">Current value</div>
      <div
        className={cn(
          "number-readout-value",
          isCorrect === null && "text-foreground",
          isCorrect === true && "text-soroban-correct",
          isCorrect === false && "text-soroban-incorrect"
        )}
      >
        {number.toLocaleString()}
      </div>
      {showExpanded && number > 0 && (
        <div className="number-readout-expanded">
          {expandedForm}
        </div>
      )}
    </div>
  )
}
