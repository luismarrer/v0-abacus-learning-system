"use client"

import { cn } from "@/lib/utils"

interface NumberDisplayProps {
  number: number
  showExpanded?: boolean
  isCorrect?: boolean | null
  className?: string
}

export function NumberDisplay({ number, showExpanded = true, isCorrect = null, className }: NumberDisplayProps) {
  const thousands = Math.floor(number / 1000)
  const hundreds = Math.floor((number % 1000) / 100)
  const tens = Math.floor((number % 100) / 10)
  const ones = number % 10

  const expandedParts = []
  if (thousands > 0) expandedParts.push(`${thousands * 1000}`)
  if (hundreds > 0) expandedParts.push(`${hundreds * 100}`)
  if (tens > 0) expandedParts.push(`${tens * 10}`)
  if (ones > 0) expandedParts.push(`${ones}`)

  const expandedForm = expandedParts.length > 0 ? expandedParts.join(" + ") : "0"

  return (
    <div className={cn("text-center", className)}>
      <div
        className={cn(
          "text-5xl md:text-7xl font-bold font-mono tracking-tight transition-colors duration-300",
          isCorrect === null && "text-foreground",
          isCorrect === true && "text-bead-correct",
          isCorrect === false && "text-bead-incorrect"
        )}
      >
        {number.toLocaleString()}
      </div>
      {showExpanded && number > 0 && (
        <div className="mt-2 text-lg md:text-xl text-muted-foreground font-mono">
          {number} = {expandedForm}
        </div>
      )}
    </div>
  )
}
