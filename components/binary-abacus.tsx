"use client"

import { cn } from "@/lib/utils"

interface BinaryBeadProps {
  active: boolean
  onClick: () => void
  status?: "neutral" | "correct" | "incorrect"
}

function BinaryBead({ active, onClick, status = "neutral" }: BinaryBeadProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "relative transition-all duration-200 ease-out",
        "focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary/50",
        "hover:brightness-110 active:scale-95",
        "w-12 h-12 md:w-14 md:h-14 rounded-full",
        "shadow-[inset_0_-2px_4px_var(--soroban-bead-shadow),inset_0_2px_4px_var(--soroban-bead-highlight),0_2px_4px_rgba(0,0,0,0.2)]",
        // Active/inactive colors
        active && status === "neutral" && "bg-[linear-gradient(to_bottom,var(--soroban-bead-1),var(--soroban-bead-2),var(--soroban-bead-3))]",
        !active && status === "neutral" && "bg-[linear-gradient(to_bottom,var(--soroban-frame-light),var(--soroban-frame),color-mix(in_oklch,var(--soroban-frame)_80%,black))]",
        status === "correct" && "bg-[linear-gradient(to_bottom,var(--soroban-correct),color-mix(in_oklch,var(--soroban-correct)_80%,black),color-mix(in_oklch,var(--soroban-correct)_60%,black))]",
        status === "incorrect" && "bg-[linear-gradient(to_bottom,var(--soroban-incorrect),color-mix(in_oklch,var(--soroban-incorrect)_80%,black),color-mix(in_oklch,var(--soroban-incorrect)_60%,black))] animate-shake"
      )}
      aria-label={`Binary bit - ${active ? "1" : "0"}`}
    >
      {/* Inner glow for active state */}
      {active && (
        <div className="absolute inset-2 rounded-full bg-[var(--soroban-bead-highlight)] opacity-20" />
      )}
      {/* Bit value display */}
      <span className={cn(
        "absolute inset-0 flex items-center justify-center font-bold text-xl md:text-2xl font-mono",
        active ? "text-[var(--soroban-text)]" : "text-[var(--soroban-text-muted)]"
      )}>
        {active ? "1" : "0"}
      </span>
    </button>
  )
}

interface BinaryColumnProps {
  power: number
  active: boolean
  onClick: () => void
  status?: "neutral" | "correct" | "incorrect"
  isFocused?: boolean
}

function BinaryColumn({ power, active, onClick, status = "neutral", isFocused = false }: BinaryColumnProps) {
  const value = Math.pow(2, power)
  
  return (
    <div className={cn(
      "flex flex-col items-center gap-2 p-2 rounded-2xl border transition-all duration-200",
      isFocused ? "border-primary/40 bg-primary/5 ring-2 ring-primary/40 shadow-[0_0_12px_rgba(var(--primary),0.15)]" : "border-transparent"
    )}>
      {/* Power label */}
      <span className="text-xs md:text-sm font-semibold text-[var(--soroban-text-muted)] font-mono">
        2<sup>{power}</sup>
      </span>
      
      {/* Value label */}
      <span className="text-xs text-[var(--soroban-text-muted)] font-mono mb-1">
        ({value})
      </span>

      {/* Binary bead */}
      <BinaryBead active={active} onClick={onClick} status={status} />

      {/* Contribution to total */}
      <div className="mt-2 text-sm md:text-base font-mono text-[var(--soroban-text)]">
        {active ? `+${value}` : ""}
      </div>
    </div>
  )
}

export type BinaryState = boolean[]

interface BinaryAbacusProps {
  bits: BinaryState // Array of 8 booleans, index 0 = highest power (2^7)
  onBitToggle: (bitIndex: number) => void
  columnStatuses?: ("neutral" | "correct" | "incorrect")[]
  focusedBitIndex?: number | null
}

export function BinaryAbacus({ bits, onBitToggle, columnStatuses, focusedBitIndex = null }: BinaryAbacusProps) {
  // bits[0] = 2^7, bits[1] = 2^6, ... bits[7] = 2^0
  const powers = [7, 6, 5, 4, 3, 2, 1, 0]

  return (
    <div className="relative rounded-2xl p-4 md:p-6 shadow-2xl overflow-hidden">
      {/* Wooden frame background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--soroban-frame),color-mix(in_oklch,var(--soroban-frame)_90%,black),var(--soroban-frame))]" />
      
      {/* Wood grain texture overlay */}
      <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJ0dXJidWxlbmNlIiBiYXNlRnJlcXVlbmN5PSIwLjA1IiBudW1PY3RhdmVzPSIyIiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI25vaXNlKSIgb3BhY2l0eT0iMC41Ii8+PC9zdmc+')]" />

      {/* Frame border effect */}
      <div className="absolute inset-0 border-8 border-[var(--soroban-frame-light)] opacity-30 rounded-2xl shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]" />
      
      {/* Frame bars */}
      <div className="absolute top-0 left-0 right-0 h-4 bg-[linear-gradient(to_bottom,var(--soroban-frame-light),var(--soroban-frame))] rounded-t-xl" />
      <div className="absolute bottom-0 left-0 right-0 h-4 bg-[linear-gradient(to_top,var(--soroban-frame-light),var(--soroban-frame))] rounded-b-xl" />
      <div className="absolute top-0 bottom-0 left-0 w-4 bg-[linear-gradient(to_right,var(--soroban-frame-light),var(--soroban-frame))] rounded-l-xl" />
      <div className="absolute top-0 bottom-0 right-0 w-4 bg-[linear-gradient(to_left,var(--soroban-frame-light),var(--soroban-frame))] rounded-r-xl" />

      {/* Columns container */}
      <div className="relative z-10 flex justify-center gap-2 md:gap-4 py-4 flex-wrap">
        {powers.map((power, index) => (
          <BinaryColumn
            key={power}
            power={power}
            active={bits[index]}
            onClick={() => onBitToggle(index)}
            status={columnStatuses?.[index] || "neutral"}
            isFocused={focusedBitIndex === index}
          />
        ))}
      </div>
    </div>
  )
}
