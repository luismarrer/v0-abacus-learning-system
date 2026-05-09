"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Info } from "lucide-react"

export function InfoPanel() {
  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Info className="w-5 h-5 text-accent" />
          How the Soroban Works
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground space-y-4">
        <p>
          The <strong className="text-foreground">soroban</strong> is a traditional Japanese abacus with two decks separated by a horizontal bar:
        </p>
        
        <div className="space-y-3 pl-2 border-l-2 border-primary/30">
          <div>
            <p className="font-semibold text-foreground">Heaven Bead (Upper Deck)</p>
            <p className="text-xs">1 bead worth <strong className="text-foreground">5</strong> when moved down to the bar</p>
          </div>
          <div>
            <p className="font-semibold text-foreground">Earth Beads (Lower Deck)</p>
            <p className="text-xs">4 beads worth <strong className="text-foreground">1 each</strong> when moved up to the bar</p>
          </div>
        </div>

        <div className="bg-muted/50 rounded-lg p-3 space-y-2">
          <p className="font-semibold text-foreground text-xs uppercase tracking-wide">Reading Numbers</p>
          <ul className="space-y-1 text-xs">
            <li><strong>0</strong> = No beads at the bar</li>
            <li><strong>1-4</strong> = Only earth beads at bar</li>
            <li><strong>5</strong> = Only heaven bead at bar</li>
            <li><strong>6-9</strong> = Heaven + earth beads</li>
          </ul>
        </div>

        <p className="pt-2 border-t border-border">
          Example: <strong className="text-foreground">7</strong> = heaven bead (5) + 2 earth beads (2) = <span className="font-mono">5 + 2</span>
        </p>
        
        <p className="text-xs text-muted-foreground/80">
          <strong>Tip:</strong> Only beads touching the center bar are counted. Click to move beads toward or away from the bar.
        </p>
      </CardContent>
    </Card>
  )
}
