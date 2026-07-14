"use client"

import { useId, useRef, type PointerEvent } from "react"
import { cn } from "@/lib/utils"
import { useFocusedHorizontalScroll } from "@/hooks/use-focused-horizontal-scroll"

export type BinaryState = boolean[]
type BinaryStatus = "neutral" | "correct" | "incorrect"

interface BinaryColumnProps {
  active: boolean
  bitIndex: number
  disabled: boolean
  interactionEpoch: number
  isFocused: boolean
  onToggle: () => void
  power: number
  status: BinaryStatus
  tabIndex: number
}

function BinaryColumn({
  active,
  bitIndex,
  disabled,
  interactionEpoch,
  isFocused,
  onToggle,
  power,
  status,
  tabIndex,
}: BinaryColumnProps) {
  const value = 2 ** power
  const pointerEpochsRef = useRef(new Map<number, number>())
  const pendingClickEpochRef = useRef<number | null>(null)

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    pendingClickEpochRef.current = null
    pointerEpochsRef.current.set(event.pointerId, interactionEpoch)
  }

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    pendingClickEpochRef.current = pointerEpochsRef.current.get(event.pointerId) ?? null
    pointerEpochsRef.current.delete(event.pointerId)
  }

  const clearPointer = (pointerId: number) => {
    pointerEpochsRef.current.delete(pointerId)
  }

  return (
    <div
      className="binary-column"
      data-bit-index={bitIndex}
      data-focused={isFocused}
      role="group"
      aria-label={`Bit 2 to the power ${power}, worth ${value}`}
    >
      <div className="binary-place-label" aria-hidden="true">
        <strong>2<sup>{power}</sup></strong>
        <span>{value}</span>
      </div>

      <button
        type="button"
        className="binary-track"
        aria-label={`Bit worth ${value}, currently ${active ? 1 : 0}`}
        aria-pressed={active}
        disabled={disabled}
        onClick={(event) => {
          if (event.detail === 0) {
            onToggle()
            return
          }

          const clickEpoch = pendingClickEpochRef.current
          pendingClickEpochRef.current = null
          if (clickEpoch === interactionEpoch) onToggle()
        }}
        onPointerCancel={(event) => clearPointer(event.pointerId)}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        tabIndex={tabIndex}
      >
        <span className="binary-rod" aria-hidden="true" />
        <span
          className="binary-bead"
          data-active={active}
          data-status={status}
          aria-hidden="true"
        >
          <span>{active ? "1" : "0"}</span>
        </span>
      </button>

      <div className="binary-contribution" aria-hidden="true">
        {active ? `+${value}` : "0"}
      </div>
    </div>
  )
}

interface BinaryAbacusProps {
  bits: BinaryState
  onBitToggle: (bitIndex: number) => void
  onFocusedBitChange?: (bitIndex: number) => void
  columnStatuses?: BinaryStatus[]
  focusedBitIndex?: number | null
  interactionEpoch?: number
  interactionDisabled?: boolean
}

export function BinaryAbacus({
  bits,
  onBitToggle,
  onFocusedBitChange,
  columnStatuses,
  focusedBitIndex = null,
  interactionEpoch = 0,
  interactionDisabled = false,
}: BinaryAbacusProps) {
  const activeFocusedIndex = focusedBitIndex ?? bits.length - 1
  const keyboardHelpId = useId()
  const frameRef = useRef<HTMLDivElement>(null)
  useFocusedHorizontalScroll(frameRef, `[data-bit-index="${activeFocusedIndex}"]`)

  return (
    <section
      className={cn("binary-instrument", interactionDisabled && "is-disabled")}
      data-abacus-keyboard-surface
      aria-label="Interactive eight-bit binary abacus"
      aria-describedby={keyboardHelpId}
      onFocusCapture={(event) => {
        const column = event.target.closest<HTMLElement>("[data-bit-index]")
        const index = Number(column?.dataset.bitIndex)
        if (Number.isInteger(index)) onFocusedBitChange?.(index)
      }}
    >
      <p className="sr-only" id={keyboardHelpId}>
        Keyboard: Left and Right choose a bit. Up or Down toggles it. Press 0 to clear it or 1 to set it.
      </p>
      <div className="binary-frame" data-testid="binary-frame" ref={frameRef}>
        <div className="binary-frame-grain" aria-hidden="true" />
        <div className="binary-columns">
          {bits.map((active, index) => (
            <BinaryColumn
              active={active}
              bitIndex={index}
              disabled={interactionDisabled}
              interactionEpoch={interactionEpoch}
              isFocused={activeFocusedIndex === index}
              key={index}
              onToggle={() => onBitToggle(index)}
              power={bits.length - 1 - index}
              status={columnStatuses?.[index] ?? "neutral"}
              tabIndex={activeFocusedIndex === index ? 0 : -1}
            />
          ))}
        </div>
      </div>
      <p className="soroban-gesture-hint">
        <span aria-hidden="true">01</span>
        Move each bead between zero and one. Swipe sideways for more rods; every step left doubles.
      </p>
    </section>
  )
}
