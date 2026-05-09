"use client"

import { cn } from "@/lib/utils"

interface BinaryNumberDisplayProps {
  bits: boolean[]
  className?: string
  isCorrect?: boolean | null
}

export function BinaryNumberDisplay({ bits, className, isCorrect = null }: BinaryNumberDisplayProps) {
  // Convert bits array to binary string
  const binaryString = bits.map(b => b ? "1" : "0").join("")
  
  // Calculate decimal value
  const decimalValue = bits.reduce((acc, bit, index) => {
    const power = bits.length - 1 - index
    return acc + (bit ? Math.pow(2, power) : 0)
  }, 0)

  // Format binary with spacing for readability (groups of 4)
  const formattedBinary = binaryString.slice(0, 4) + " " + binaryString.slice(4)

  return (
    <div className={cn("text-center space-y-4", className)}>
      {/* Binary representation */}
      <div>
        <div className="text-sm text-muted-foreground uppercase tracking-wider mb-1">Binary</div>
        <div
          className={cn(
            "text-4xl md:text-5xl font-bold font-mono tracking-widest transition-colors duration-300",
            isCorrect === null && "text-foreground",
            isCorrect === true && "text-bead-correct",
            isCorrect === false && "text-bead-incorrect"
          )}
        >
          {formattedBinary}
        </div>
      </div>

      {/* Equals sign */}
      <div className="text-2xl text-muted-foreground">=</div>

      {/* Decimal representation */}
      <div>
        <div className="text-sm text-muted-foreground uppercase tracking-wider mb-1">Decimal</div>
        <div
          className={cn(
            "text-5xl md:text-6xl font-bold font-mono transition-colors duration-300",
            isCorrect === null && "text-foreground",
            isCorrect === true && "text-bead-correct",
            isCorrect === false && "text-bead-incorrect"
          )}
        >
          {decimalValue}
        </div>
      </div>

      {/* Breakdown explanation */}
      {decimalValue > 0 && (
        <div className="text-sm text-muted-foreground font-mono pt-2">
          {bits
            .map((bit, index) => {
              if (!bit) return null
              const power = bits.length - 1 - index
              const value = Math.pow(2, power)
              return `2^${power}`
            })
            .filter(Boolean)
            .join(" + ")}{" "}
          ={" "}
          {bits
            .map((bit, index) => {
              if (!bit) return null
              const power = bits.length - 1 - index
              return Math.pow(2, power)
            })
            .filter(Boolean)
            .join(" + ")}{" "}
          = {decimalValue}
        </div>
      )}
    </div>
  )
}
