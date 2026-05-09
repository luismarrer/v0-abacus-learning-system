"use client"

import { useState, useEffect } from "react"
import { X, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function LandscapePrompt() {
  const [showPrompt, setShowPrompt] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const checkOrientation = () => {
      // Only show on mobile portrait mode (narrow screens)
      const isMobilePortrait = window.innerWidth < 640 && window.innerHeight > window.innerWidth
      setShowPrompt(isMobilePortrait && !dismissed)
    }

    checkOrientation()
    window.addEventListener("resize", checkOrientation)
    window.addEventListener("orientationchange", checkOrientation)

    return () => {
      window.removeEventListener("resize", checkOrientation)
      window.removeEventListener("orientationchange", checkOrientation)
    }
  }, [dismissed])

  if (!showPrompt) return null

  return (
    <div className={cn(
      "fixed bottom-4 left-4 right-4 z-50",
      "bg-card border border-border rounded-lg shadow-lg",
      "p-4 flex items-center gap-3",
      "animate-in slide-in-from-bottom-4 duration-300"
    )}>
      <div className="flex-shrink-0 p-2 rounded-full bg-primary/10">
        <RotateCcw className="w-5 h-5 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">Rotate for better experience</p>
        <p className="text-xs text-muted-foreground">
          Landscape mode provides more space for the abacus
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="flex-shrink-0 h-8 w-8 p-0"
        onClick={() => setDismissed(true)}
      >
        <X className="w-4 h-4" />
        <span className="sr-only">Dismiss</span>
      </Button>
    </div>
  )
}
