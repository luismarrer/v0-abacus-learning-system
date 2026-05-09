"use client"

import { cn } from "@/lib/utils"

interface BeadProps {
  active: boolean
  onClick: () => void
  status?: "neutral" | "correct" | "incorrect"
}

function Bead({ active, onClick, status = "neutral" }: BeadProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-12 h-12 md:w-14 md:h-14 rounded-full transition-all duration-300 ease-out",
        "shadow-md hover:scale-105 active:scale-95",
        "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary",
        active && status === "neutral" && "bg-bead-active shadow-lg",
        !active && "bg-bead-inactive opacity-40",
        active && status === "correct" && "bg-bead-correct shadow-lg",
        active && status === "incorrect" && "bg-bead-incorrect shadow-lg animate-shake"
      )}
      aria-label={active ? "Active bead" : "Inactive bead"}
    />
  )
}

interface AbacusColumnProps {
  label: string
  value: number
  activeBeads: number
  onBeadClick: (beadIndex: number) => void
  status?: "neutral" | "correct" | "incorrect"
}

function AbacusColumn({ label, value, activeBeads, onBeadClick, status = "neutral" }: AbacusColumnProps) {
  const beads = Array.from({ length: 9 }, (_, i) => i)
  
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-xs md:text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <div className="relative flex flex-col items-center">
        {/* Rod */}
        <div className="absolute top-0 bottom-0 w-2 bg-rod rounded-full z-0" />
        
        {/* Beads container */}
        <div className="relative z-10 flex flex-col gap-1 py-2">
          {beads.map((beadIndex) => (
            <Bead
              key={beadIndex}
              active={beadIndex < activeBeads}
              onClick={() => onBeadClick(beadIndex)}
              status={beadIndex < activeBeads ? status : "neutral"}
            />
          ))}
        </div>
      </div>
      <div className="mt-2 text-2xl md:text-3xl font-bold text-foreground font-mono">
        {activeBeads}
      </div>
      <div className="text-xs text-muted-foreground">
        = {activeBeads * value}
      </div>
    </div>
  )
}

interface AbacusProps {
  beadCounts: number[]
  onBeadCountChange: (columnIndex: number, count: number) => void
  columnStatuses?: ("neutral" | "correct" | "incorrect")[]
}

export function Abacus({ beadCounts, onBeadCountChange, columnStatuses }: AbacusProps) {
  const columns = [
    { label: "Thousands", value: 1000 },
    { label: "Hundreds", value: 100 },
    { label: "Tens", value: 10 },
    { label: "Ones", value: 1 },
  ]

  const handleBeadClick = (columnIndex: number, beadIndex: number) => {
    const currentCount = beadCounts[columnIndex]
    // If clicking on an active bead, deactivate it and all above it
    // If clicking on an inactive bead, activate it and all below it
    if (beadIndex < currentCount) {
      onBeadCountChange(columnIndex, beadIndex)
    } else {
      onBeadCountChange(columnIndex, beadIndex + 1)
    }
  }

  return (
    <div className="relative bg-card rounded-2xl p-6 md:p-8 shadow-xl border-4 border-frame">
      {/* Frame top bar */}
      <div className="absolute top-0 left-0 right-0 h-3 bg-frame rounded-t-xl" />
      
      {/* Frame bottom bar */}
      <div className="absolute bottom-0 left-0 right-0 h-3 bg-frame rounded-b-xl" />
      
      <div className="flex justify-center gap-6 md:gap-10 py-4">
        {columns.map((column, index) => (
          <AbacusColumn
            key={column.label}
            label={column.label}
            value={column.value}
            activeBeads={beadCounts[index]}
            onBeadClick={(beadIndex) => handleBeadClick(index, beadIndex)}
            status={columnStatuses?.[index] || "neutral"}
          />
        ))}
      </div>
    </div>
  )
}
