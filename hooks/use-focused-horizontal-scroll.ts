"use client"

import { useEffect, type RefObject } from "react"

export function useFocusedHorizontalScroll(
  frameRef: RefObject<HTMLElement | null>,
  targetSelector: string,
) {
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return

    let animationFrame = 0
    const alignTarget = () => {
      cancelAnimationFrame(animationFrame)
      animationFrame = requestAnimationFrame(() => {
        const target = frame.querySelector<HTMLElement>(targetSelector)
        if (!target) return
        const centeredLeft = target.offsetLeft - ((frame.clientWidth - target.clientWidth) / 2)
        const maximumLeft = Math.max(0, frame.scrollWidth - frame.clientWidth)
        frame.scrollLeft = Math.max(0, Math.min(maximumLeft, centeredLeft))
      })
    }

    alignTarget()
    window.addEventListener("resize", alignTarget)
    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(alignTarget)
    resizeObserver?.observe(frame)

    return () => {
      cancelAnimationFrame(animationFrame)
      window.removeEventListener("resize", alignTarget)
      resizeObserver?.disconnect()
    }
  }, [frameRef, targetSelector])
}
