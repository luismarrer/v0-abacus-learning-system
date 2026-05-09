"use client"

import { useSorobanTheme, type SorobanTheme } from "./soroban-theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Palette, Check } from "lucide-react"
import { cn } from "@/lib/utils"

const themes: { value: SorobanTheme; label: string; description: string }[] = [
  {
    value: "classic-wood",
    label: "Classic Wood",
    description: "Realistic wooden abacus",
  },
  {
    value: "minimal-light",
    label: "Minimal Light",
    description: "Clean and modern",
  },
  {
    value: "dark-focus",
    label: "Dark Mode",
    description: "High contrast for focus",
  },
]

export function ThemeSwitcher() {
  const { theme, setTheme } = useSorobanTheme()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Palette className="w-4 h-4" />
          <span className="hidden sm:inline">Theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {themes.map((t) => (
          <DropdownMenuItem
            key={t.value}
            onClick={() => setTheme(t.value)}
            className={cn(
              "flex items-center justify-between cursor-pointer",
              theme === t.value && "bg-accent"
            )}
          >
            <div className="flex flex-col">
              <span className="font-medium">{t.label}</span>
              <span className="text-xs text-muted-foreground">{t.description}</span>
            </div>
            {theme === t.value && <Check className="w-4 h-4 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
