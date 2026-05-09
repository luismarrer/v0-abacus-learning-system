"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Info } from "lucide-react"

export function InfoPanel() {
  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Info className="w-5 h-5 text-accent" />
          How Place Value Works
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground space-y-3">
        <p>
          Each column on the abacus represents a different <strong className="text-foreground">place value</strong>:
        </p>
        <ul className="space-y-2 ml-4">
          <li className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span><strong className="text-foreground">Ones</strong> - Each bead = 1</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span><strong className="text-foreground">Tens</strong> - Each bead = 10</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span><strong className="text-foreground">Hundreds</strong> - Each bead = 100</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span><strong className="text-foreground">Thousands</strong> - Each bead = 1000</span>
          </li>
        </ul>
        <p className="pt-2 border-t border-border">
          For example: <strong className="text-foreground">342</strong> = 3 hundreds + 4 tens + 2 ones = <span className="font-mono">300 + 40 + 2</span>
        </p>
        <p className="text-xs">
          <strong>Tip:</strong> Click any bead to activate/deactivate it. All beads below will follow!
        </p>
      </CardContent>
    </Card>
  )
}
