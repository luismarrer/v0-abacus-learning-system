"use client"

import { cn } from "@/lib/utils"

interface BeadProps {
  active: boolean
  onClick: () => void
  status?: "neutral" | "correct" | "incorrect"
  isHeavenBead?: boolean
}

function Bead({ active, onClick, status = "neutral", isHeavenBead = false }: BeadProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "relative transition-all duration-200 ease-out",
        "focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary/50",
        "hover:brightness-110 active:scale-95",
        // Bead shape - wider than tall, oval-like
        isHeavenBead ? "w-14 h-7 md:w-16 md:h-8" : "w-14 h-6 md:w-16 md:h-7",
        "rounded-full",
        // Shadow and depth using theme colors
        "shadow-[inset_0_-2px_4px_var(--soroban-bead-shadow),inset_0_2px_4px_var(--soroban-bead-highlight),0_2px_4px_rgba(0,0,0,0.2)]",
        // Colors based on state - using CSS variables
        status === "neutral" && "bg-[linear-gradient(to_bottom,var(--soroban-bead-1),var(--soroban-bead-2),var(--soroban-bead-3))]",
        status === "correct" && "bg-[linear-gradient(to_bottom,var(--soroban-correct),color-mix(in_oklch,var(--soroban-correct)_80%,black),color-mix(in_oklch,var(--soroban-correct)_60%,black))]",
        status === "incorrect" && "bg-[linear-gradient(to_bottom,var(--soroban-incorrect),color-mix(in_oklch,var(--soroban-incorrect)_80%,black),color-mix(in_oklch,var(--soroban-incorrect)_60%,black))] animate-shake"
      )}
      aria-label={`${isHeavenBead ? "Heaven" : "Earth"} bead - ${active ? "active" : "inactive"}`}
    >
      {/* Wood grain effect */}
      <div className="absolute inset-0 rounded-full opacity-30 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.1)_20%,transparent_40%,rgba(255,255,255,0.05)_60%,transparent_100%)]" />
      {/* Center hole effect */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto w-3 h-3 rounded-full bg-[var(--soroban-bead-shadow)] shadow-inner" />
    </button>
  )
}

interface SorobanColumnProps {
  label: string
  value: number
  heavenActive: boolean
  earthActive: number // 0-4, how many earth beads are active
  onHeavenClick: () => void
  onEarthClick: (beadIndex: number) => void
  status?: "neutral" | "correct" | "incorrect"
  isFocused?: boolean
}

function SorobanColumn({
  label,
  value,
  heavenActive,
  earthActive,
  onHeavenClick,
  onEarthClick,
  status = "neutral",
  isFocused = false
}: SorobanColumnProps) {
  const earthBeads = [0, 1, 2, 3] // 4 earth beads
  const columnValue = (heavenActive ? 5 : 0) + earthActive

  return (
    <div className={cn(
      "flex flex-col items-center p-2 rounded-2xl border transition-all duration-200",
      isFocused ? "border-primary/40 bg-primary/5 ring-2 ring-primary/40 shadow-[0_0_12px_rgba(var(--primary),0.15)]" : "border-transparent"
    )}>
      {/* Label */}
      <span className="text-xs md:text-sm font-semibold text-[var(--soroban-text-muted)] uppercase tracking-wider mb-2">
        {label}
      </span>

      <div className="relative flex flex-col items-center">
        {/* Rod - vertical wooden rod */}
        <div className="absolute top-0 bottom-0 w-1.5 bg-[linear-gradient(to_right,var(--soroban-rod),color-mix(in_oklch,var(--soroban-rod)_80%,white),var(--soroban-rod))] rounded-full z-0 shadow-inner" />

        {/* Heaven section (upper deck) */}
        <div className="relative z-10 flex flex-col items-center h-20 md:h-24 justify-end pb-1">
          <div
            className={cn(
              "transition-all duration-200 ease-out",
              heavenActive ? "translate-y-0" : "-translate-y-8 md:-translate-y-10"
            )}
          >
            <Bead
              active={heavenActive}
              onClick={onHeavenClick}
              status={heavenActive ? status : "neutral"}
              isHeavenBead
            />
          </div>
        </div>

        {/* Reckoning bar / Divider */}
        <div className="relative z-20 w-20 md:w-24 h-3 bg-[linear-gradient(to_bottom,var(--soroban-bar),color-mix(in_oklch,var(--soroban-bar)_70%,black),var(--soroban-bar))] shadow-lg flex items-center justify-center">
          <div className="w-full h-0.5 bg-[var(--soroban-frame-light)] opacity-30" />
        </div>

        {/* Earth section (lower deck) */}
        <div className="relative z-10 flex flex-col items-center h-32 md:h-40 justify-start pt-1 gap-0.5">
          {earthBeads.map((beadIndex) => {
            // Beads move UP toward divider when active
            // Active beads are counted from the top (closest to divider)
            const isActive = beadIndex < earthActive
            return (
              <div
                key={beadIndex}
                className={cn(
                  "transition-all duration-200 ease-out",
                  isActive ? "translate-y-0" : "translate-y-4 md:translate-y-5"
                )}
              >
                <Bead
                  active={isActive}
                  onClick={() => onEarthClick(beadIndex)}
                  status={isActive ? status : "neutral"}
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Column value display */}
      <div className="mt-3 flex flex-col items-center">
        <div className="text-2xl md:text-3xl font-bold text-[var(--soroban-text)] font-mono">
          {columnValue}
        </div>
        <div className="text-xs text-[var(--soroban-text-muted)]">
          = {columnValue * value}
        </div>
      </div>
    </div>
  )
}

// Soroban state: for each column, we store { heaven: boolean, earth: number (0-4) }
export interface SorobanState {
  heaven: boolean
  earth: number
}

interface AbacusProps {
  columnStates: SorobanState[]
  onColumnChange: (columnIndex: number, state: SorobanState) => void
  columnStatuses?: ("neutral" | "correct" | "incorrect")[]
  focusedColumnIndex?: number | null
}

export function Abacus({
  columnStates,
  onColumnChange,
  columnStatuses,
  focusedColumnIndex = null
}: AbacusProps) {
  const columns = [
    { label: "Thousands", value: 1000 },
    { label: "Hundreds", value: 100 },
    { label: "Tens", value: 10 },
    { label: "Ones", value: 1 },
  ]

  const handleHeavenClick = (columnIndex: number) => {
    const current = columnStates[columnIndex]
    onColumnChange(columnIndex, { ...current, heaven: !current.heaven })
  }

  const handleEarthClick = (columnIndex: number, beadIndex: number) => {
    const current = columnStates[columnIndex]
    // If clicking an active bead, deactivate it and all below
    // If clicking an inactive bead, activate it and all above
    if (beadIndex < current.earth) {
      // Clicking active bead - deactivate down to this position
      onColumnChange(columnIndex, { ...current, earth: beadIndex })
    } else {
      // Clicking inactive bead - activate up to and including this bead
      onColumnChange(columnIndex, { ...current, earth: beadIndex + 1 })
    }
  }

  return (
    <div className="relative rounded-2xl p-4 md:p-6 shadow-2xl overflow-hidden">
      {/* Wooden frame background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--soroban-frame),color-mix(in_oklch,var(--soroban-frame)_90%,black),var(--soroban-frame))]" />
      
      {/* Wood grain texture overlay */}
      <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJ0dXJidWxlbmNlIiBiYXNlRnJlcXVlbmN5PSIwLjA1IiBudW1PY3RhdmVzPSIyIiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI25vaXNlKSIgb3BhY2l0eT0iMC41Ii8+PC9zdmc+')]" />

      {/* Frame border effect */}
      <div className="absolute inset-0 border-8 border-[var(--soroban-frame-light)] opacity-30 rounded-2xl shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]" />
      
      {/* Top frame bar */}
      <div className="absolute top-0 left-0 right-0 h-4 bg-[linear-gradient(to_bottom,var(--soroban-frame-light),var(--soroban-frame))] rounded-t-xl" />
      
      {/* Bottom frame bar */}
      <div className="absolute bottom-0 left-0 right-0 h-4 bg-[linear-gradient(to_top,var(--soroban-frame-light),var(--soroban-frame))] rounded-b-xl" />
      
      {/* Left frame bar */}
      <div className="absolute top-0 bottom-0 left-0 w-4 bg-[linear-gradient(to_right,var(--soroban-frame-light),var(--soroban-frame))] rounded-l-xl" />
      
      {/* Right frame bar */}
      <div className="absolute top-0 bottom-0 right-0 w-4 bg-[linear-gradient(to_left,var(--soroban-frame-light),var(--soroban-frame))] rounded-r-xl" />

      {/* Columns container */}
      <div className="relative z-10 flex justify-center gap-4 md:gap-8 py-4">
        {columns.map((column, index) => (
          <SorobanColumn
            key={column.label}
            label={column.label}
            value={column.value}
            heavenActive={columnStates[index].heaven}
            earthActive={columnStates[index].earth}
            onHeavenClick={() => handleHeavenClick(index)}
            onEarthClick={(beadIndex) => handleEarthClick(index, beadIndex)}
            status={columnStatuses?.[index] || "neutral"}
            isFocused={focusedColumnIndex === index}
          />
        ))}
      </div>
    </div>
  )
}
