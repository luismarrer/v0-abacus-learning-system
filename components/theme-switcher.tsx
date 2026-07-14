"use client"

import { useSorobanTheme, type SorobanTheme } from "./soroban-theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Palette } from "lucide-react"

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
        <Button
          variant="outline"
          size="icon-lg"
          className="touch-control"
          aria-label="Choose visual theme"
          title="Choose visual theme"
        >
          <Palette className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value) => setTheme(value as SorobanTheme)}
        >
          {themes.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              className="cursor-pointer"
            >
              <div className="flex flex-col">
                <span className="font-medium">{option.label}</span>
                <span className="text-xs text-muted-foreground">{option.description}</span>
              </div>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
