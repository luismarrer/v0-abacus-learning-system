"use client"

import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react"
import { cn } from "@/lib/utils"
import { useFocusedHorizontalScroll } from "@/hooks/use-focused-horizontal-scroll"
import {
  createSorobanMove,
  createSorobanActionId,
  type SorobanMove,
} from "@/lib/soroban-operations"

const TAP_SLOP = 5
const SWIPE_THRESHOLD = 14

export interface SorobanState {
  heaven: boolean
  earth: number
}

type BeadStatus = "neutral" | "correct" | "incorrect"

interface BeadProps {
  active: boolean
  ariaLabel: string
  deck: "heaven" | "earth"
  disabled?: boolean
  groupDragOffset?: number
  interactionEpoch: number
  isGroupMoving?: boolean
  onPointerActionEnd?: (pointerId: number) => void
  onPointerActionStart?: (pointerId: number) => number
  onDragPreview?: (offset: number, moving: boolean) => void
  onMoveAway: (actionId?: number) => void
  onMoveToward: (actionId?: number) => void
  onToggle: (actionId?: number) => void
  status?: BeadStatus
  tabIndex?: number
}

function Bead({
  active,
  ariaLabel,
  deck,
  disabled = false,
  groupDragOffset,
  interactionEpoch,
  isGroupMoving = false,
  onDragPreview,
  onPointerActionEnd,
  onPointerActionStart,
  onMoveAway,
  onMoveToward,
  onToggle,
  status = "neutral",
  tabIndex,
}: BeadProps) {
  const startYRef = useRef<number | null>(null)
  const pointerIdRef = useRef<number | null>(null)
  const actionIdRef = useRef<number | null>(null)
  const pointerTypeRef = useRef<string | null>(null)
  const maximumTravelRef = useRef(0)
  const pendingClickActionIdRef = useRef<number | null>(null)
  const suppressClickRef = useRef(false)
  const ignoreClicksUntilRef = useRef(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragOffset, setDragOffset] = useState(0)
  const onDragPreviewRef = useRef(onDragPreview)
  const onPointerActionEndRef = useRef(onPointerActionEnd)
  const previousInteractionEpochRef = useRef(interactionEpoch)

  useLayoutEffect(() => {
    onDragPreviewRef.current = onDragPreview
    onPointerActionEndRef.current = onPointerActionEnd
  }, [onDragPreview, onPointerActionEnd])

  const clearPointerSession = useCallback(() => {
    const pointerId = pointerIdRef.current
    startYRef.current = null
    pointerIdRef.current = null
    actionIdRef.current = null
    pointerTypeRef.current = null
    maximumTravelRef.current = 0
    pendingClickActionIdRef.current = null
    setIsDragging(false)
    setDragOffset(0)
    onDragPreviewRef.current?.(0, false)
    if (pointerId !== null) onPointerActionEndRef.current?.(pointerId)
  }, [])

  useLayoutEffect(() => {
    if (previousInteractionEpochRef.current === interactionEpoch) return
    previousInteractionEpochRef.current = interactionEpoch
    if (pointerIdRef.current === null) return

    suppressClickRef.current = true
    ignoreClicksUntilRef.current = Date.now() + 500
    clearPointerSession()
  }, [clearPointerSession, interactionEpoch])

  const getAllowedDragOffset = (deltaY: number) => {
    const allowedSign = deck === "heaven"
      ? active ? -1 : 1
      : active ? 1 : -1
    if (deltaY * allowedSign <= 0) return 0
    return deltaY
  }

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return
    if (pointerIdRef.current !== null) {
      suppressClickRef.current = true
      ignoreClicksUntilRef.current = Date.now() + 500
      return
    }

    pointerIdRef.current = event.pointerId
    actionIdRef.current = onPointerActionStart?.(event.pointerId) ?? createSorobanActionId()
    pointerTypeRef.current = event.pointerType
    startYRef.current = event.clientY
    maximumTravelRef.current = 0
    pendingClickActionIdRef.current = null
    suppressClickRef.current = false
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== event.pointerId || startYRef.current === null) return
    const deltaY = event.clientY - startYRef.current
    maximumTravelRef.current = Math.max(maximumTravelRef.current, Math.abs(deltaY))
    const allowedOffset = getAllowedDragOffset(deltaY)
    if (Math.abs(deltaY) > TAP_SLOP) {
      setIsDragging(true)
      suppressClickRef.current = true
      onDragPreview?.(allowedOffset, true)
    } else {
      onDragPreview?.(allowedOffset, false)
    }
    setDragOffset(allowedOffset)
  }

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== event.pointerId || startYRef.current === null) return

    const deltaY = event.clientY - startYRef.current
    const maximumTravel = Math.max(maximumTravelRef.current, Math.abs(deltaY))
    const allowedOffset = getAllowedDragOffset(deltaY)
    const pointerType = pointerTypeRef.current
    const actionId = actionIdRef.current ?? undefined
    clearPointerSession()

    if (pointerType !== "mouse") {
      suppressClickRef.current = true
      ignoreClicksUntilRef.current = Date.now() + 500
    }

    if (maximumTravel <= TAP_SLOP) {
      if (pointerType === "mouse") pendingClickActionIdRef.current = actionId ?? null
      else onToggle(actionId)
      return
    }

    suppressClickRef.current = true
    if (Math.abs(allowedOffset) < SWIPE_THRESHOLD) return

    const movedDown = allowedOffset > 0
    const movedTowardBar = deck === "heaven" ? movedDown : !movedDown
    if (movedTowardBar) onMoveToward(actionId)
    else onMoveAway(actionId)
  }

  return (
    <button
      type="button"
      className="soroban-bead"
      data-active={active}
      data-deck={deck}
      data-dragging={isDragging}
      data-moving={isDragging || isGroupMoving}
      data-status={status}
      style={{
        "--soroban-drag-y": `${groupDragOffset ?? dragOffset}px`,
      } as CSSProperties}
      aria-label={ariaLabel}
      aria-pressed={active}
      disabled={disabled}
      tabIndex={tabIndex}
      onClick={(event) => {
        const isKeyboardActivation = event.detail === 0
        const hasPendingMouseClick = !isKeyboardActivation
          && pendingClickActionIdRef.current !== null
        const pendingClickActionId = isKeyboardActivation
          ? undefined
          : pendingClickActionIdRef.current ?? undefined
        pendingClickActionIdRef.current = null
        if (!isKeyboardActivation && suppressClickRef.current) {
          suppressClickRef.current = false
          return
        }
        if (
          !isKeyboardActivation
          && !hasPendingMouseClick
          && Date.now() < ignoreClicksUntilRef.current
        ) return
        onToggle(pendingClickActionId)
      }}
      onLostPointerCapture={(event) => {
        if (pointerIdRef.current !== event.pointerId) return
        suppressClickRef.current = true
        ignoreClicksUntilRef.current = Date.now() + 500
        clearPointerSession()
      }}
      onPointerCancel={(event) => {
        if (pointerIdRef.current !== event.pointerId) return
        suppressClickRef.current = true
        ignoreClicksUntilRef.current = Date.now() + 500
        clearPointerSession()
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <span className="soroban-bead-body" aria-hidden="true">
        <span className="soroban-bead-hole" />
      </span>
    </button>
  )
}

interface SorobanColumnProps {
  index: number
  label: string
  shortLabel: string
  value: number
  state: SorobanState
  onChange: (state: SorobanState, move: SorobanMove) => void
  status?: BeadStatus
  isFocused?: boolean
  interactionEpoch: number
  onPointerActionEnd: (pointerId: number) => void
  onPointerActionStart: (pointerId: number) => number
  showGuides: boolean
  disabled?: boolean
}

function SorobanColumn({
  index,
  label,
  shortLabel,
  value,
  state,
  onChange,
  status = "neutral",
  isFocused = false,
  interactionEpoch,
  onPointerActionEnd,
  onPointerActionStart,
  showGuides,
  disabled = false,
}: SorobanColumnProps) {
  const columnValue = (state.heaven ? 5 : 0) + state.earth
  const nextEarthDragPreviewSequenceRef = useRef(0)
  const [earthDragPreviews, setEarthDragPreviews] = useState<Array<{
    beadIndex: number
    offset: number
    sequence: number
    wasActive: boolean
  } | null>>(() => [null, null, null, null])

  const commitChange = (
    nextState: SorobanState,
    deck: "heaven" | "earth",
    actionId?: number,
  ) => {
    const move = createSorobanMove(state, nextState, deck, index, actionId)
    if (move) onChange(nextState, move)
  }

  const setHeaven = (heaven: boolean, actionId?: number) => {
    if (state.heaven !== heaven) commitChange({ ...state, heaven }, "heaven", actionId)
  }

  const toggleEarthBead = (beadIndex: number, actionId?: number) => {
    commitChange({ ...state, earth: beadIndex < state.earth ? beadIndex : beadIndex + 1 }, "earth", actionId)
  }

  const moveEarthToward = (beadIndex: number, actionId?: number) => {
    if (state.earth < beadIndex + 1) commitChange({ ...state, earth: beadIndex + 1 }, "earth", actionId)
  }

  const moveEarthAway = (beadIndex: number, actionId?: number) => {
    if (state.earth > beadIndex) commitChange({ ...state, earth: beadIndex }, "earth", actionId)
  }

  return (
    <div
      className="soroban-column"
      data-column-index={index}
      data-focused={isFocused}
      role="group"
      aria-label={`${label} column, digit ${columnValue}, contributes ${columnValue * value}`}
    >
      <div className={cn("soroban-place-label", !showGuides && "opacity-0")} aria-hidden={!showGuides}>
        <span className="soroban-place-long">{label}</span>
        <span className="soroban-place-short">{shortLabel}</span>
        <small>{value.toLocaleString()}</small>
      </div>

      <div className="soroban-rod" aria-hidden="true" />

      <div className="soroban-heaven-deck">
        <div className="soroban-heaven-bead" data-active={state.heaven}>
          <Bead
            active={state.heaven}
            deck="heaven"
            disabled={disabled}
            interactionEpoch={interactionEpoch}
            onPointerActionEnd={onPointerActionEnd}
            onPointerActionStart={onPointerActionStart}
            status={state.heaven ? status : "neutral"}
            ariaLabel={`${label} heaven bead, worth 5, ${state.heaven ? "at" : "away from"} the bar`}
            onToggle={(actionId) => setHeaven(!state.heaven, actionId)}
            onMoveToward={(actionId) => setHeaven(true, actionId)}
            onMoveAway={(actionId) => setHeaven(false, actionId)}
            tabIndex={isFocused ? 0 : -1}
          />
        </div>
      </div>

      <div className="soroban-bar-space" aria-hidden="true">
        {(index === 2 || index === 5 || index === 8) && (
          <span className="soroban-unit-marker" data-primary={index === 8} />
        )}
      </div>

      <div className="soroban-earth-deck">
        {[0, 1, 2, 3].map((beadIndex) => {
          const active = beadIndex < state.earth
          const earthDragPreview = earthDragPreviews.reduce<NonNullable<
            (typeof earthDragPreviews)[number]
          > | null>((latest, preview) => {
            if (preview === null) return latest
            const movesWithPreview = preview.wasActive
              ? beadIndex >= preview.beadIndex && beadIndex < state.earth
              : beadIndex >= state.earth && beadIndex <= preview.beadIndex
            if (!movesWithPreview || (latest && latest.sequence > preview.sequence)) return latest
            return preview
          }, null)
          return (
            <div
              className="soroban-earth-bead"
              data-active={active}
              data-index={beadIndex}
              key={beadIndex}
            >
              <Bead
                active={active}
                deck="earth"
                disabled={disabled}
                groupDragOffset={earthDragPreview?.offset}
                interactionEpoch={interactionEpoch}
                isGroupMoving={earthDragPreview !== null}
                onDragPreview={(offset, moving) => {
                  const sequence = moving
                    ? nextEarthDragPreviewSequenceRef.current + 1
                    : 0
                  if (moving) nextEarthDragPreviewSequenceRef.current = sequence
                  setEarthDragPreviews((previous) => previous.map((preview, index) => (
                    index === beadIndex
                      ? moving ? { beadIndex, offset, sequence, wasActive: active } : null
                      : preview
                  )))
                }}
                onPointerActionEnd={onPointerActionEnd}
                onPointerActionStart={onPointerActionStart}
                status={active ? status : "neutral"}
                ariaLabel={`${label} earth bead ${beadIndex + 1} of 4, worth 1, ${active ? "at" : "away from"} the bar`}
                onToggle={(actionId) => toggleEarthBead(beadIndex, actionId)}
                onMoveToward={(actionId) => moveEarthToward(beadIndex, actionId)}
                onMoveAway={(actionId) => moveEarthAway(beadIndex, actionId)}
                tabIndex={-1}
              />
            </div>
          )
        })}
      </div>

      <div className={cn("soroban-column-reading", !showGuides && "opacity-0")} aria-hidden={!showGuides}>
        <strong>{columnValue}</strong>
        <span>{columnValue ? `${columnValue} × ${value.toLocaleString()}` : "clear"}</span>
      </div>
    </div>
  )
}

interface AbacusProps {
  columnStates: SorobanState[]
  onColumnChange: (columnIndex: number, state: SorobanState, move?: SorobanMove) => void
  onActionStateChange?: (actionId: number, active: boolean) => void
  onFocusedColumnChange?: (columnIndex: number) => void
  columnStatuses?: BeadStatus[]
  focusedColumnIndex?: number | null
  interactionEpoch?: number
  showGuides?: boolean
  interactionDisabled?: boolean
}

const columns = [
  { label: "Hundred millions", shortLabel: "100M", value: 100_000_000 },
  { label: "Ten millions", shortLabel: "10M", value: 10_000_000 },
  { label: "Millions", shortLabel: "1M", value: 1_000_000 },
  { label: "Hundred thousands", shortLabel: "100K", value: 100_000 },
  { label: "Ten thousands", shortLabel: "10K", value: 10_000 },
  { label: "Thousands", shortLabel: "1K", value: 1000 },
  { label: "Hundreds", shortLabel: "100", value: 100 },
  { label: "Tens", shortLabel: "10", value: 10 },
  { label: "Ones", shortLabel: "1", value: 1 },
]

export function Abacus({
  columnStates,
  onColumnChange,
  onActionStateChange,
  onFocusedColumnChange,
  columnStatuses,
  focusedColumnIndex = null,
  interactionEpoch = 0,
  showGuides = true,
  interactionDisabled = false,
}: AbacusProps) {
  const activeFocusedIndex = focusedColumnIndex ?? columns.length - 1
  const keyboardHelpId = useId()
  const frameRef = useRef<HTMLDivElement>(null)
  const pointerActionRef = useRef<{
    actionId: number
    pointerIds: Set<number>
  } | null>(null)
  const pointerActionIdsRef = useRef(new Map<number, number>())
  const actionPointerCountsRef = useRef(new Map<number, number>())
  const startPointerAction = useCallback((pointerId: number) => {
    const existingActionId = pointerActionIdsRef.current.get(pointerId)
    if (existingActionId !== undefined) return existingActionId

    if (pointerActionRef.current === null) {
      pointerActionRef.current = {
        actionId: createSorobanActionId(),
        pointerIds: new Set(),
      }
    }
    const actionId = pointerActionRef.current.actionId
    pointerActionRef.current.pointerIds.add(pointerId)
    pointerActionIdsRef.current.set(pointerId, actionId)
    const pointerCount = (actionPointerCountsRef.current.get(actionId) ?? 0) + 1
    actionPointerCountsRef.current.set(actionId, pointerCount)
    if (pointerCount === 1) onActionStateChange?.(actionId, true)
    return actionId
  }, [onActionStateChange])
  const endPointerAction = useCallback((pointerId: number) => {
    const actionId = pointerActionIdsRef.current.get(pointerId)
    if (actionId === undefined) return

    pointerActionIdsRef.current.delete(pointerId)
    const joiningAction = pointerActionRef.current
    if (joiningAction?.pointerIds.has(pointerId)) {
      joiningAction.pointerIds.delete(pointerId)
      // Once release begins, later fingers belong to a new physical action.
      pointerActionRef.current = null
    }

    const pointerCount = (actionPointerCountsRef.current.get(actionId) ?? 1) - 1
    if (pointerCount > 0) {
      actionPointerCountsRef.current.set(actionId, pointerCount)
      return
    }

    actionPointerCountsRef.current.delete(actionId)
    onActionStateChange?.(actionId, false)
  }, [onActionStateChange])
  useFocusedHorizontalScroll(frameRef, `[data-column-index="${activeFocusedIndex}"]`)

  return (
    <section
      className="soroban-instrument"
      aria-label="Interactive nine-column Japanese soroban"
      aria-describedby={keyboardHelpId}
      data-disabled={interactionDisabled}
      data-abacus-keyboard-surface
      onFocusCapture={(event) => {
        const column = event.target.closest<HTMLElement>("[data-column-index]")
        const index = Number(column?.dataset.columnIndex)
        if (Number.isInteger(index)) onFocusedColumnChange?.(index)
      }}
    >
      <p className="sr-only" id={keyboardHelpId}>
        Keyboard: Left and Right choose a rod. Up toggles the heaven bead. Down raises one earth bead; S clears one. P performs a two-finger pinch for six; keep P held and press Down up to three more times for seven through nine.
      </p>
      <div
        className="soroban-frame"
        ref={frameRef}
        data-testid="soroban-frame"
        data-show-guides={showGuides}
      >
        <div className="soroban-frame-grain" aria-hidden="true" />
        <div className="soroban-columns">
          <div className="soroban-reckoning-bar" aria-hidden="true" />
          {columns.map((column, index) => (
            <SorobanColumn
              key={column.label}
              index={index}
              {...column}
              state={columnStates[index]}
              onChange={(state, move) => onColumnChange(index, state, move)}
              status={columnStatuses?.[index] ?? "neutral"}
              isFocused={activeFocusedIndex === index}
              interactionEpoch={interactionEpoch}
              onPointerActionEnd={endPointerAction}
              onPointerActionStart={startPointerAction}
              showGuides={showGuides}
              disabled={interactionDisabled}
            />
          ))}
        </div>
      </div>
      <p className="soroban-gesture-hint">
        <span aria-hidden="true">↕</span>
        Slide to the bar. Swipe sideways for more rods. Thumb raises earth beads; the index finger clears them. Keyboard: P + Down extends a pinch through 9.
      </p>
    </section>
  )
}
