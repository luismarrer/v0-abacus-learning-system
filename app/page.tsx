"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { type SorobanState } from "@/components/abacus"
import { type BinaryState } from "@/components/binary-abacus"
import { AbacusWorkspace } from "@/components/abacus-workspace"
import { TrainingMode } from "@/components/training-mode"
import { InfoPanel } from "@/components/info-panel"
import { SorobanThemeProvider } from "@/components/soroban-theme-provider"
import { SensorySettingsProvider, useSensorySettings } from "@/components/sensory-provider"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  BarChart2,
  Binary,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Maximize2,
  Minimize2,
  RotateCcw,
  Vibrate,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react"
import { useAudioSynth } from "@/hooks/use-audio-synth"
import { StatsDashboard } from "@/components/stats-dashboard"
import { TutorialMode } from "@/components/tutorial-mode"
import {
  calculateTotal,
  numberToSorobanStates,
  calculateBinaryTotal,
  numberToBinaryState,
  SOROBAN_COLUMN_COUNT,
} from "@/lib/abacus-math"
import { appendSessionHistory, type SessionLog } from "@/lib/session-history"
import {
  applySorobanMove,
  appendSorobanMove,
  createSorobanActionId,
  createSorobanMove,
  type SorobanMove,
} from "@/lib/soroban-operations"

// Initial state: all beads inactive
const createInitialColumnStates = (): SorobanState[] => Array.from(
  { length: SOROBAN_COLUMN_COUNT },
  () => ({ heaven: false, earth: 0 }),
)

const initialColumnStates = createInitialColumnStates()

// Initial binary state: 8 bits all off
const initialBinaryState: BinaryState = [false, false, false, false, false, false, false, false]

function SorobanApp() {
  const [columnStates, setColumnStates] = useState<SorobanState[]>(initialColumnStates)
  const [binaryBits, setBinaryBits] = useState<BinaryState>(initialBinaryState)
  const [sorobanMoves, setSorobanMoves] = useState<SorobanMove[]>([])
  const [activeSorobanActionIds, setActiveSorobanActionIds] = useState<ReadonlySet<number>>(
    () => new Set(),
  )
  const [isBinaryMode, setIsBinaryMode] = useState(false)
  const [mode, setMode] = useState<"explore" | "training" | "stats" | "tutorial">("explore")
  const [focusedColumnIndex, setFocusedColumnIndex] = useState<number | null>(SOROBAN_COLUMN_COUNT - 1)
  const [showGuides, setShowGuides] = useState(true)
  const [instrumentFocus, setInstrumentFocus] = useState(false)
  const [interactionEpoch, setInteractionEpoch] = useState(0)
  const [trainingInteractionLocked, setTrainingInteractionLocked] = useState(false)
  const keyboardPinchActionRef = useRef<{
    actionId: number
    columnIndex: number
  } | null>(null)
  const { playBeadClack } = useAudioSynth()
  const {
    hapticsEnabled,
    hapticsSupported,
    pulseHaptic,
    setHapticsEnabled,
    setSoundEnabled,
    soundEnabled,
  } = useSensorySettings()

  // Calculate current number from column states
  const currentNumber = calculateTotal(columnStates)

  // Calculate current number from binary bits
  const currentBinaryNumber = calculateBinaryTotal(binaryBits)

  const handleSorobanActionStateChange = useCallback((actionId: number, active: boolean) => {
    setActiveSorobanActionIds((previous) => {
      if (active === previous.has(actionId)) return previous
      const next = new Set(previous)
      if (active) next.add(actionId)
      else next.delete(actionId)
      return next
    })
  }, [])

  const cancelActiveInteractions = useCallback(() => {
    keyboardPinchActionRef.current = null
    setActiveSorobanActionIds(new Set())
    setInteractionEpoch((previous) => previous + 1)
  }, [])
  const handleColumnChange = useCallback((
    columnIndex: number,
    state: SorobanState,
    move?: SorobanMove,
  ) => {
    setColumnStates((previous) => move
      ? applySorobanMove(previous, move)
      : previous.map((column, index) => index === columnIndex ? state : column))
    setFocusedColumnIndex(columnIndex)
    if (move) setSorobanMoves((previous) => appendSorobanMove(previous, move))
    pulseHaptic(8)

    const pan = ((columnIndex / (SOROBAN_COLUMN_COUNT - 1)) * 1.4) - 0.7
    playBeadClack(move?.deck === "heaven" ? "heaven" : "earth", pan)
  }, [playBeadClack, pulseHaptic])

  const handleBitToggle = useCallback((bitIndex: number) => {
    setBinaryBits((previous) => previous.map((bit, index) => (
      index === bitIndex ? !bit : bit
    )) as BinaryState)
    setFocusedColumnIndex(bitIndex)
    pulseHaptic(6)
    const pan = ((bitIndex / (initialBinaryState.length - 1)) * 1.4) - 0.7
    playBeadClack("soft", pan)
  }, [playBeadClack, pulseHaptic])

  const replaceColumnStates = useCallback((states: SorobanState[]) => {
    setColumnStates(states.map((state) => ({ ...state })))
    setSorobanMoves([])
    cancelActiveInteractions()
  }, [cancelActiveInteractions])

  const replaceBinaryBits = useCallback((bits: BinaryState) => {
    setBinaryBits([...bits])
    cancelActiveInteractions()
  }, [cancelActiveInteractions])

  const handleReset = useCallback(() => {
    const hadValue = isBinaryMode ? currentBinaryNumber !== 0 : currentNumber !== 0
    if (isBinaryMode) {
      replaceBinaryBits(initialBinaryState)
    } else {
      replaceColumnStates(createInitialColumnStates())
    }
    if (hadValue) {
      pulseHaptic([5, 14, 5])
      playBeadClack("soft", -0.45)
      playBeadClack("soft", 0)
      playBeadClack("soft", 0.45)
    }
  }, [
    currentBinaryNumber,
    currentNumber,
    isBinaryMode,
    playBeadClack,
    pulseHaptic,
    replaceBinaryBits,
    replaceColumnStates,
  ])

  const handleInstrumentChange = useCallback((binary: boolean) => {
    if (binary === isBinaryMode) return

    setIsBinaryMode(binary)
    setFocusedColumnIndex(binary ? 7 : SOROBAN_COLUMN_COUNT - 1)
    if (binary) {
      replaceBinaryBits(initialBinaryState)
    }
    else replaceColumnStates(createInitialColumnStates())
  }, [isBinaryMode, replaceBinaryBits, replaceColumnStates])

  // Training mode: set up a challenge with target (and optionally starting number for addition)
  const handleNewChallenge = useCallback((target: number, startingNumber?: number) => {
    if (isBinaryMode) {
      replaceBinaryBits(numberToBinaryState(0)) // start challenge from 0
    } else {
      if (startingNumber !== undefined) {
        // Addition mode: start with the starting number already set
        replaceColumnStates(numberToSorobanStates(startingNumber))
      } else {
        // Represent mode: start from zero
        replaceColumnStates(createInitialColumnStates())
      }
    }
  }, [isBinaryMode, replaceBinaryBits, replaceColumnStates])

  const toggleGuides = useCallback(() => {
    cancelActiveInteractions()
    setShowGuides((visible) => !visible)
  }, [cancelActiveInteractions])

  const toggleInstrumentFocus = useCallback(() => {
    cancelActiveInteractions()
    setInstrumentFocus((focused) => !focused)
  }, [cancelActiveInteractions])

  const handleTrainingInteractionLockChange = useCallback((locked: boolean) => {
    if (locked) cancelActiveInteractions()
    setTrainingInteractionLocked(locked)
  }, [cancelActiveInteractions])

  const handleSessionEnd = useCallback((sessionData: {
    mode: string
    correctCount: number
    totalCount: number
    averageTimeMs: number
    bestTimeMs: number
  }) => {
    const newSession: SessionLog = {
      id: `sess_${Date.now()}`,
      timestamp: Date.now(),
      ...sessionData
    }

    appendSessionHistory(newSession)
  }, [])

  const requestInstrumentFocus = useCallback((index: number, binary: boolean) => {
    setFocusedColumnIndex(index)
    requestAnimationFrame(() => {
      const selector = binary
        ? `[data-bit-index="${index}"] button`
        : `[data-column-index="${index}"] .soroban-bead`
      document.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true })
    })
  }, [])

  const restoreTrainingInstrumentFocus = useCallback(() => {
    requestInstrumentFocus(
      focusedColumnIndex ?? (isBinaryMode ? 7 : SOROBAN_COLUMN_COUNT - 1),
      isBinaryMode,
    )
  }, [focusedColumnIndex, isBinaryMode, requestInstrumentFocus])

  useEffect(() => {
    if (!instrumentFocus) return

    const leaveInstrumentFocus = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      cancelActiveInteractions()
      setInstrumentFocus(false)
    }
    window.addEventListener("keydown", leaveInstrumentFocus)
    return () => window.removeEventListener("keydown", leaveInstrumentFocus)
  }, [cancelActiveInteractions, instrumentFocus])

  // Keyboard shortcuts are scoped to the instrument so tabs and menus keep native behavior.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target
      if (!(target instanceof HTMLElement) || !target.closest("[data-abacus-keyboard-surface]")) return

      const focusColumn = (index: number) => {
        setFocusedColumnIndex(index)
        requestAnimationFrame(() => {
          const selector = isBinaryMode
            ? `[data-bit-index="${index}"] button`
            : `[data-column-index="${index}"] .soroban-bead`
          document.querySelector<HTMLButtonElement>(selector)?.focus()
        })
      }

      const visibleColumnIndexes = isBinaryMode
        ? Array.from({ length: 8 }, (_, index) => index)
        : Array.from(document.querySelectorAll<HTMLElement>("[data-column-index]"))
          .filter((column) => column.offsetParent !== null)
          .map((column) => Number(column.dataset.columnIndex))
          .filter(Number.isInteger)

      const adjacentColumn = (direction: -1 | 1) => {
        const currentPosition = focusedColumnIndex === null
          ? -1
          : visibleColumnIndexes.indexOf(focusedColumnIndex)
        const fallbackPosition = direction === 1 ? 0 : visibleColumnIndexes.length - 1
        if (currentPosition === -1) return visibleColumnIndexes[fallbackPosition]
        return visibleColumnIndexes[
          (currentPosition + direction + visibleColumnIndexes.length) % visibleColumnIndexes.length
        ]
      }

      if (e.key.toLowerCase() === "r") {
        if (e.repeat || mode !== "explore" || trainingInteractionLocked) return
        e.preventDefault()
        handleReset()
        return
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault()
        focusColumn(adjacentColumn(-1))
        return
      }

      if (e.key === "ArrowRight") {
        e.preventDefault()
        focusColumn(adjacentColumn(1))
        return
      }

      if (trainingInteractionLocked) return

      if (focusedColumnIndex !== null) {
        if (isBinaryMode) {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault()
            if (e.repeat) return
            handleBitToggle(focusedColumnIndex)
            return
          }
          if (e.key === "0") {
            e.preventDefault()
            if (binaryBits[focusedColumnIndex]) {
              handleBitToggle(focusedColumnIndex)
            }
            return
          }
          if (e.key === "1") {
            e.preventDefault()
            if (!binaryBits[focusedColumnIndex]) {
              handleBitToggle(focusedColumnIndex)
            }
            return
          }
        } else {
          if (e.key.toLowerCase() === "p") {
            e.preventDefault()
            if (e.repeat) return
            const current = columnStates[focusedColumnIndex]
            if (!current.heaven && current.earth < 4) {
              const actionId = createSorobanActionId()
              handleSorobanActionStateChange(actionId, true)
              keyboardPinchActionRef.current = {
                actionId,
                columnIndex: focusedColumnIndex,
              }
              const withHeaven = { ...current, heaven: true }
              const withPinch = { heaven: true, earth: current.earth + 1 }
              handleColumnChange(
                focusedColumnIndex,
                withHeaven,
                createSorobanMove(
                  current,
                  withHeaven,
                  "heaven",
                  focusedColumnIndex,
                  actionId,
                ) ?? undefined,
              )
              handleColumnChange(
                focusedColumnIndex,
                withPinch,
                createSorobanMove(
                  withHeaven,
                  withPinch,
                  "earth",
                  focusedColumnIndex,
                  actionId,
                ) ?? undefined,
              )
            } else {
              const activePinch = keyboardPinchActionRef.current
              if (activePinch) handleSorobanActionStateChange(activePinch.actionId, false)
              keyboardPinchActionRef.current = null
            }
            return
          }
          if (e.key === "ArrowUp") {
            e.preventDefault()
            if (e.repeat) return
            const current = columnStates[focusedColumnIndex]
            const next = { ...current, heaven: !current.heaven }
            handleColumnChange(
              focusedColumnIndex,
              next,
              createSorobanMove(current, next, "heaven", focusedColumnIndex) ?? undefined,
            )
            return
          }
          if (e.key === "ArrowDown") {
            e.preventDefault()
            const current = columnStates[focusedColumnIndex]
            if (current.earth < 4) {
              const next = { ...current, earth: current.earth + 1 }
              const pinchAction = keyboardPinchActionRef.current
              const actionId = pinchAction?.columnIndex === focusedColumnIndex
                ? pinchAction.actionId
                : undefined
              handleColumnChange(
                focusedColumnIndex,
                next,
                createSorobanMove(
                  current,
                  next,
                  "earth",
                  focusedColumnIndex,
                  actionId,
                ) ?? undefined,
              )
            }
            return
          }
          if (e.key === "s" || e.key === "S") {
            e.preventDefault()
            const current = columnStates[focusedColumnIndex]
            if (current.earth > 0) {
              const next = { ...current, earth: current.earth - 1 }
              handleColumnChange(
                focusedColumnIndex,
                next,
                createSorobanMove(current, next, "earth", focusedColumnIndex) ?? undefined,
              )
            }
            return
          }
          if (e.key >= "0" && e.key <= "9") {
            if (mode !== "explore") return
            e.preventDefault()
            const val = parseInt(e.key, 10)
            const current = columnStates[focusedColumnIndex]
            const next = {
              heaven: val >= 5,
              earth: val >= 5 ? val - 5 : val,
            }
            if (current.heaven !== next.heaven || current.earth !== next.earth) {
              handleColumnChange(focusedColumnIndex, next)
            }
            return
          }
        }
      }
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "p") return
      const activePinch = keyboardPinchActionRef.current
      keyboardPinchActionRef.current = null
      if (activePinch) handleSorobanActionStateChange(activePinch.actionId, false)
    }
    const clearKeyboardPinch = () => {
      const activePinch = keyboardPinchActionRef.current
      keyboardPinchActionRef.current = null
      if (activePinch) handleSorobanActionStateChange(activePinch.actionId, false)
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)
    window.addEventListener("blur", clearKeyboardPinch)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
      window.removeEventListener("blur", clearKeyboardPinch)
    }
  }, [
    focusedColumnIndex,
    isBinaryMode,
    columnStates,
    binaryBits,
    handleColumnChange,
    handleBitToggle,
    handleReset,
    handleSorobanActionStateChange,
    mode,
    trainingInteractionLocked,
  ])

  return (
    <main className="app-shell" data-instrument-focus={instrumentFocus}>
      <div className="app-shell-inner">
        <header className="app-header">
          <div className="app-brand">
            <span className="app-brand-mark" aria-hidden="true">算</span>
            <div>
              <p className="app-eyebrow">Interactive Japanese abacus</p>
              <h1>Soroban Studio</h1>
            </div>
          </div>

          <div className="app-header-actions">
            <div className="instrument-switcher" role="group" aria-label="Choose an instrument">
              <button
                type="button"
                aria-pressed={!isBinaryMode}
                onClick={() => handleInstrumentChange(false)}
              >
                Soroban
              </button>
              <button
                type="button"
                aria-pressed={isBinaryMode}
                onClick={() => handleInstrumentChange(true)}
              >
                <Binary aria-hidden="true" />
                Binary
              </button>
            </div>
            <ThemeSwitcher />
          </div>
        </header>

        <Tabs
          value={mode}
          onValueChange={(value) => {
            cancelActiveInteractions()
            setInstrumentFocus(false)
            setMode(value as "explore" | "training" | "stats" | "tutorial")
          }}
          className="mode-layout"
        >
          <TabsList className="mode-tabs" aria-label="Learning mode">
            <TabsTrigger value="explore">
              <BookOpen aria-hidden="true" />
              <span>Explore</span>
            </TabsTrigger>
            <TabsTrigger value="tutorial">
              <GraduationCap aria-hidden="true" />
              <span>Tutorial</span>
            </TabsTrigger>
            <TabsTrigger value="training">
              <Zap aria-hidden="true" />
              <span>Training</span>
            </TabsTrigger>
            <TabsTrigger value="stats">
              <BarChart2 aria-hidden="true" />
              <span>Progress</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="explore" className="mode-panel">
            <div className="workspace-toolbar">
              <div>
                <p className="workspace-kicker">Free practice</p>
                <h2>{isBinaryMode ? "Build a binary value" : "Feel the place value"}</h2>
              </div>
              <div className="workspace-actions" aria-label="Instrument settings">
                {!isBinaryMode && !instrumentFocus && (
                  <Button
                    variant="outline"
                    size="icon-lg"
                    className="touch-control"
                    aria-label={showGuides ? "Hide learning guides" : "Show learning guides"}
                    aria-pressed={showGuides}
                    title={showGuides ? "Hide learning guides" : "Show learning guides"}
                    onClick={toggleGuides}
                  >
                    {showGuides ? <Eye /> : <EyeOff />}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="touch-control"
                  aria-label={instrumentFocus ? "Exit instrument focus" : "Enter instrument focus"}
                  aria-pressed={instrumentFocus}
                  title={instrumentFocus ? "Exit instrument focus (Esc)" : "Fill the tablet with the instrument"}
                  onClick={toggleInstrumentFocus}
                >
                  {instrumentFocus ? <Minimize2 /> : <Maximize2 />}
                </Button>
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="touch-control"
                  aria-label={soundEnabled ? "Turn sound off" : "Turn sound on"}
                  aria-pressed={soundEnabled}
                  title={soundEnabled ? "Sound on" : "Sound off"}
                  onClick={() => setSoundEnabled(!soundEnabled)}
                >
                  {soundEnabled ? <Volume2 /> : <VolumeX />}
                </Button>
                <Button
                  variant="outline"
                  size="icon-lg"
                  className="touch-control"
                  aria-label={!hapticsSupported
                    ? "Vibration is unavailable in this browser"
                    : hapticsEnabled ? "Turn vibration off" : "Turn vibration on"}
                  aria-pressed={hapticsEnabled}
                  title={!hapticsSupported
                    ? "Vibration unavailable"
                    : hapticsEnabled ? "Vibration on" : "Vibration off"}
                  disabled={!hapticsSupported}
                  onClick={() => setHapticsEnabled(!hapticsEnabled)}
                >
                  <Vibrate className={hapticsEnabled && hapticsSupported ? "" : "opacity-40"} />
                </Button>
                <Button
                  variant="outline"
                  className="touch-control reset-control"
                  onClick={handleReset}
                >
                  <RotateCcw />
                  <span>Clear</span>
                </Button>
              </div>
            </div>

            <AbacusWorkspace
              binaryBits={binaryBits}
              columnStates={columnStates}
              currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
              focusedColumnIndex={focusedColumnIndex}
              interactionEpoch={interactionEpoch}
              isBinaryMode={isBinaryMode}
              onBitToggle={handleBitToggle}
              onActionStateChange={handleSorobanActionStateChange}
              onColumnChange={handleColumnChange}
              onFocusedColumnChange={setFocusedColumnIndex}
              showGuides={showGuides && !instrumentFocus}
            />

            {!isBinaryMode && <InfoPanel />}
          </TabsContent>

          <TabsContent value="training" className="mode-panel">
            <div className="guided-mode">
              <TrainingMode
                key={isBinaryMode ? "binary-training" : "soroban-training"}
                activeSorobanActionIds={activeSorobanActionIds}
                currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
                isBinaryMode={isBinaryMode}
                maxNumber={isBinaryMode ? 255 : 9999}
                sorobanMoves={sorobanMoves}
                onNewChallenge={handleNewChallenge}
                onInteractionLockChange={handleTrainingInteractionLockChange}
                onRequestInstrumentFocus={restoreTrainingInstrumentFocus}
                onReset={handleReset}
                onSessionEnd={handleSessionEnd}
              />
              <AbacusWorkspace
                binaryBits={binaryBits}
                columnStates={columnStates}
                currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
                focusedColumnIndex={focusedColumnIndex}
                interactionEpoch={interactionEpoch}
                isBinaryMode={isBinaryMode}
                onBitToggle={handleBitToggle}
                onActionStateChange={handleSorobanActionStateChange}
                onColumnChange={handleColumnChange}
                onFocusedColumnChange={setFocusedColumnIndex}
                showGuides={showGuides}
                interactionDisabled={trainingInteractionLocked}
              />
            </div>
          </TabsContent>

          <TabsContent value="tutorial" className="mode-panel">
            <div className="guided-mode">
              <TutorialMode
                activeSorobanActionIds={activeSorobanActionIds}
                currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
                isBinaryMode={isBinaryMode}
                columnStates={columnStates}
                binaryBits={binaryBits}
                sorobanMoves={sorobanMoves}
                onSetColumnStates={replaceColumnStates}
                onSetBinaryBits={replaceBinaryBits}
                onSetBinaryMode={setIsBinaryMode}
                onRequestFocus={requestInstrumentFocus}
              />
              <AbacusWorkspace
                binaryBits={binaryBits}
                columnStates={columnStates}
                currentNumber={isBinaryMode ? currentBinaryNumber : currentNumber}
                focusedColumnIndex={focusedColumnIndex}
                interactionEpoch={interactionEpoch}
                isBinaryMode={isBinaryMode}
                onBitToggle={handleBitToggle}
                onActionStateChange={handleSorobanActionStateChange}
                onColumnChange={handleColumnChange}
                onFocusedColumnChange={setFocusedColumnIndex}
                showGuides
              />
            </div>
          </TabsContent>

          <TabsContent value="stats" className="mode-panel">
            <StatsDashboard />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}

export default function AbacusLearningSystem() {
  return (
    <SorobanThemeProvider>
      <SensorySettingsProvider>
        <SorobanApp />
      </SensorySettingsProvider>
    </SorobanThemeProvider>
  )
}
