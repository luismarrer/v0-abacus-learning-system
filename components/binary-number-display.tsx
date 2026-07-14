"use client"

import { cn } from "@/lib/utils"

interface BinaryNumberDisplayProps {
  bits: boolean[]
  className?: string
  isCorrect?: boolean | null
}

export function BinaryNumberDisplay({
  bits,
  className,
  isCorrect = null,
}: BinaryNumberDisplayProps) {
  const binaryString = bits.map((bit) => bit ? "1" : "0").join("")
  const formattedBinary = `${binaryString.slice(0, 4)} ${binaryString.slice(4)}`
  const decimalValue = bits.reduce((total, bit, index) => (
    total + (bit ? 2 ** (bits.length - 1 - index) : 0)
  ), 0)
  const activePowers = bits.flatMap((bit, index) => (
    bit ? [`2^${bits.length - 1 - index}`] : []
  ))

  return (
    <div
      className={cn("number-readout binary-number-readout", className)}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="number-readout-label">Decimal value</div>
      <div
        className={cn(
          "number-readout-value",
          isCorrect === null && "text-foreground",
          isCorrect === true && "text-soroban-correct",
          isCorrect === false && "text-soroban-incorrect",
        )}
      >
        {decimalValue}
      </div>
      <div className="number-readout-expanded binary-number-detail">
        <strong>{formattedBinary}</strong>
        <span>{activePowers.length > 0 ? activePowers.join(" + ") : "all bits clear"}</span>
      </div>
    </div>
  )
}
