"use client"

import { Abacus, type SorobanState } from "@/components/abacus"
import { BinaryAbacus, type BinaryState } from "@/components/binary-abacus"
import { BinaryNumberDisplay } from "@/components/binary-number-display"
import { NumberDisplay } from "@/components/number-display"
import { type SorobanMove } from "@/lib/soroban-operations"
import { cn } from "@/lib/utils"

interface AbacusWorkspaceProps {
  binaryBits: BinaryState
  className?: string
  columnStates: SorobanState[]
  currentNumber: number
  focusedColumnIndex: number | null
  interactionEpoch?: number
  isBinaryMode: boolean
  interactionDisabled?: boolean
  onBitToggle: (bitIndex: number) => void
  onActionStateChange?: (actionId: number, active: boolean) => void
  onColumnChange: (columnIndex: number, state: SorobanState, move?: SorobanMove) => void
  onFocusedColumnChange?: (columnIndex: number) => void
  showGuides?: boolean
}

export function AbacusWorkspace({
  binaryBits,
  className,
  columnStates,
  currentNumber,
  focusedColumnIndex,
  interactionEpoch = 0,
  isBinaryMode,
  interactionDisabled = false,
  onBitToggle,
  onActionStateChange,
  onColumnChange,
  onFocusedColumnChange,
  showGuides = true,
}: AbacusWorkspaceProps) {
  return (
    <div className={cn("abacus-workspace", className)}>
      {isBinaryMode ? (
        <BinaryNumberDisplay bits={binaryBits} className="workspace-readout" />
      ) : (
        <NumberDisplay number={currentNumber} showExpanded className="workspace-readout" />
      )}

      {isBinaryMode ? (
        <BinaryAbacus
          bits={binaryBits}
          onBitToggle={onBitToggle}
          onFocusedBitChange={onFocusedColumnChange}
          focusedBitIndex={focusedColumnIndex}
          interactionEpoch={interactionEpoch}
          interactionDisabled={interactionDisabled}
        />
      ) : (
        <Abacus
          columnStates={columnStates}
          onActionStateChange={onActionStateChange}
          onColumnChange={onColumnChange}
          onFocusedColumnChange={onFocusedColumnChange}
          focusedColumnIndex={focusedColumnIndex}
          interactionEpoch={interactionEpoch}
          showGuides={showGuides}
          interactionDisabled={interactionDisabled}
        />
      )}
    </div>
  )
}
