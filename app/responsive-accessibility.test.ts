import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8")

function blockFor(source: string, marker: string) {
  const markerIndex = source.indexOf(marker)
  if (markerIndex === -1) throw new Error(`Missing CSS marker: ${marker}`)

  const blockStart = source.indexOf("{", markerIndex)
  if (blockStart === -1) throw new Error(`Missing CSS block for: ${marker}`)

  let depth = 1
  for (let index = blockStart + 1; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1
    if (source[index] === "}") depth -= 1
    if (depth === 0) return source.slice(blockStart + 1, index)
  }

  throw new Error(`Unclosed CSS block for: ${marker}`)
}

function selectorFor(source: string, marker: string) {
  const markerIndex = source.indexOf(marker)
  if (markerIndex === -1) throw new Error(`Missing CSS marker: ${marker}`)

  const blockStart = source.indexOf("{", markerIndex)
  if (blockStart === -1) throw new Error(`Missing CSS block for: ${marker}`)
  return source.slice(markerIndex, blockStart)
}

describe("responsive accessibility CSS contracts", () => {
  it("reflows readouts in a narrow named container without reducing their type size", () => {
    expect(blockFor(css, ".abacus-workspace")).toContain(
      "container: abacus-workspace / inline-size",
    )

    const fallback = blockFor(
      css,
      "@container abacus-workspace (max-width: 34rem)",
    )
    const readout = blockFor(fallback, ".number-readout")

    expect(readout).toContain("grid-template-columns: minmax(0, 1fr)")
    expect(fallback).toMatch(
      /\.number-readout-value,\s*\.number-readout-expanded,[\s\S]*?\{\s*overflow-wrap: anywhere;/,
    )
    expect(fallback).not.toContain("font-size")
    expect(blockFor(css, ".number-readout-value")).toContain(
      "font-size: clamp(2.7rem, 7vw, 4.8rem)",
    )
  })

  it("clips the focused readout visually without removing its live region", () => {
    const hiddenChromeSelector = selectorFor(
      css,
      '.app-shell[data-instrument-focus="true"] .app-header,',
    )
    const focusedReadout = blockFor(
      css,
      '.app-shell[data-instrument-focus="true"] .workspace-readout',
    )

    expect(hiddenChromeSelector).not.toContain("workspace-readout")
    expect(focusedReadout).toContain("clip-path: inset(50%)")
    expect(focusedReadout).toContain("overflow: hidden")
    expect(focusedReadout).not.toContain("display: none")
  })

  it("contains guided-panel overscroll and disables instrument callouts", () => {
    expect(blockFor(css, ".guided-mode > :first-child")).toContain(
      "overscroll-behavior-block: contain",
    )
    expect(blockFor(css, ".soroban-instrument")).toContain(
      "-webkit-touch-callout: none",
    )
    expect(blockFor(css, ".binary-instrument")).toContain(
      "-webkit-touch-callout: none",
    )
  })

  it("adapts Training controls to the panel instead of the viewport", () => {
    expect(blockFor(css, ".training-panel")).toContain(
      "container-name: training-panel",
    )
    expect(blockFor(
      css,
      "@container training-panel (max-width: 34rem)",
    )).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))")
    expect(blockFor(
      css,
      "@container training-panel (max-width: 30rem)",
    )).toContain("grid-template-columns: minmax(0, 1fr)")
    const narrow = blockFor(
      css,
      "@container training-panel (max-width: 24rem)",
    )
    expect(narrow).toContain("grid-template-columns: minmax(0, 1fr)")
    expect(blockFor(narrow, ".training-challenge-meta")).toContain(
      "flex-direction: column",
    )
    expect(blockFor(
      narrow,
      '.training-challenge-meta [data-slot="badge"]',
    )).toContain("white-space: normal")
  })

  it("reflows Tutorial cards against their side-panel width", () => {
    expect(blockFor(css, ".tutorial-panel")).toContain(
      "container-name: tutorial-panel",
    )

    const compact = blockFor(
      css,
      "@container tutorial-panel (max-width: 34rem)",
    )
    expect(blockFor(compact, ".technique-card")).toContain(
      "grid-template-columns: auto minmax(0, 1fr)",
    )
    expect(blockFor(compact, ".tutorial-feedback")).toContain(
      "grid-template-columns: auto minmax(0, 1fr)",
    )

    const narrow = blockFor(
      css,
      "@container tutorial-panel (max-width: 22rem)",
    )
    expect(blockFor(narrow, ".technique-card,")).toContain(
      "grid-template-columns: minmax(0, 1fr)",
    )
    expect(blockFor(narrow, ".tutorial-step-navigation")).toContain(
      "width: 100%",
    )
  })

  it("does not let phone viewport rules override narrow panel reflow", () => {
    const phone = blockFor(css, "@media (max-width: 520px)")

    expect(phone).not.toContain(".training-controls")
    expect(phone).not.toContain(".technique-card")
    expect(phone).not.toContain(".tutorial-feedback")
  })

  it("allows page gestures from empty frame space while beads keep horizontal panning", () => {
    expect(blockFor(css, ".soroban-frame")).not.toContain("touch-action")
    expect(blockFor(css, ".soroban-bead")).toContain("touch-action: pan-x")
  })

  it("uses system highlight colors for every selected control family", () => {
    const forcedColors = blockFor(css, "@media (forced-colors: active)")
    const selectedControls = blockFor(
      forcedColors,
      '.instrument-switcher button[aria-pressed="true"],',
    )
    const selectedControlSelector = selectorFor(
      forcedColors,
      '.instrument-switcher button[aria-pressed="true"],',
    )

    expect(selectedControlSelector).toContain(
      '.mode-tabs [role="tab"][aria-selected="true"]',
    )
    expect(selectedControlSelector).toContain('.touch-control[aria-pressed="true"]')
    expect(selectedControlSelector).toContain(
      '.training-segments button[aria-pressed="true"]',
    )
    expect(selectedControls).toContain("background: Highlight !important")
    expect(selectedControls).toContain("color: HighlightText !important")
  })
})
