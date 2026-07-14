import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8")
const buttonSource = readFileSync(
  new URL("../components/ui/button.tsx", import.meta.url),
  "utf8",
)
const tabsSource = readFileSync(
  new URL("../components/ui/tabs.tsx", import.meta.url),
  "utf8",
)
const statsSource = readFileSync(
  new URL("../components/stats-dashboard.tsx", import.meta.url),
  "utf8",
)
const uiDirectory = new URL("../components/ui/", import.meta.url)
const uiSources = readdirSync(uiDirectory)
  .filter((filename) => filename.endsWith(".tsx"))
  .map((filename) => readFileSync(new URL(filename, uiDirectory), "utf8"))

function colorFromBlock(selector: string, property: string) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const block = css.match(new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\n\\}`))?.[1]
  const value = block?.match(new RegExp(`${property}:\\s*(#[0-9a-f]{6})`, "i"))?.[1]
  if (!value) throw new Error(`Missing ${property} in ${selector}`)
  return value
}

function channels(hex: string) {
  return [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16))
}

function luminance(hex: string) {
  const [red, green, blue] = channels(hex).map((value) => {
    const channel = value / 255
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return (0.2126 * red) + (0.7152 * green) + (0.0722 * blue)
}

function contrast(first: string, second: string) {
  const firstLuminance = luminance(first)
  const secondLuminance = luminance(second)
  return (Math.max(firstLuminance, secondLuminance) + 0.05)
    / (Math.min(firstLuminance, secondLuminance) + 0.05)
}

function blend(foreground: string, background: string, alpha: number) {
  const foregroundChannels = channels(foreground)
  const backgroundChannels = channels(background)
  return `#${foregroundChannels.map((channel, index) => (
    Math.round((channel * alpha) + (backgroundChannels[index] * (1 - alpha)))
      .toString(16)
      .padStart(2, "0")
  )).join("")}`
}

describe("status color contrast", () => {
  const card = colorFromBlock(":root", "--card")

  it.each(["--soroban-correct", "--soroban-incorrect"])(
    "%s remains readable on its tinted feedback surface",
    (property) => {
      const foreground = colorFromBlock(":root", property)
      const tintedCard = blend(foreground, card, 0.05)

      expect(contrast(foreground, card)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(foreground, tintedCard)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each([
    [":root", "light"],
    [".theme-minimal-light", "minimal"],
    [".theme-dark-focus,\n.dark", "dark"],
  ])("keeps %s muted labels readable", (selector) => {
    const foreground = colorFromBlock(selector, "--muted-foreground")
    const background = colorFromBlock(selector, "--card")

    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5)
  })

  it("keeps dark-theme feedback colors readable", () => {
    const selector = ".theme-dark-focus,\n.dark"
    const background = colorFromBlock(selector, "--card")

    for (const property of ["--soroban-correct", "--soroban-incorrect"]) {
      const foreground = colorFromBlock(selector, property)
      expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(foreground, blend(foreground, background, 0.05)))
        .toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each([
    [":root", "classic"],
    [".theme-minimal-light", "minimal"],
    [".theme-dark-focus,\n.dark", "dark"],
  ])("keeps the %s chart and instrument indicators distinguishable", (selector) => {
    expect(contrast(
      colorFromBlock(selector, "--chart-best-time"),
      colorFromBlock(selector, "--card"),
    )).toBeGreaterThanOrEqual(4.5)
    expect(contrast(
      colorFromBlock(selector, "--soroban-focus-ring"),
      colorFromBlock(selector, "--soroban-stage"),
    )).toBeGreaterThanOrEqual(3)
  })

  it("keeps destructive text and its filled pair readable in the dark theme", () => {
    const selector = ".theme-dark-focus,\n.dark"
    const destructive = colorFromBlock(selector, "--destructive")
    const card = colorFromBlock(selector, "--card")
    const destructiveForeground = colorFromBlock(selector, "--destructive-foreground")

    expect(contrast(destructive, card)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(destructive, blend(destructive, card, 0.1)))
      .toBeGreaterThanOrEqual(4.5)
    expect(contrast(destructiveForeground, destructive)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(destructiveForeground, blend(destructive, card, 0.9)))
      .toBeGreaterThanOrEqual(4.5)
  })

  it("uses full-contrast focus rings across reusable UI primitives", () => {
    expect(css).toContain("@apply border-border outline-ring;")
    expect(css).not.toContain("outline-ring/50")

    for (const source of [buttonSource, tabsSource]) {
      expect(source).toContain("focus-visible:ring-ring")
    }
    for (const source of uiSources) {
      expect(source).not.toContain("ring-ring/50")
      expect(source).not.toContain("ring-destructive/20")
      expect(source).not.toContain("ring-destructive/40")
    }

    for (const selector of [
      ":root",
      ".theme-minimal-light",
      ".theme-dark-focus,\n.dark",
    ]) {
      expect(contrast(
        colorFromBlock(selector, "--ring"),
        colorFromBlock(selector, "--card"),
      )).toBeGreaterThanOrEqual(3)
      expect(contrast(
        colorFromBlock(selector, "--ring"),
        colorFromBlock(selector, "--muted"),
      )).toBeGreaterThanOrEqual(3)
    }
  })

  it("uses the semantic foreground for filled destructive actions", () => {
    expect(buttonSource).toContain("bg-destructive text-destructive-foreground")
    expect(statsSource).toContain("bg-destructive text-destructive-foreground")
    expect(statsSource).not.toContain("bg-destructive text-white")
  })
})
