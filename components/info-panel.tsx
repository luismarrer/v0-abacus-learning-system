"use client"

import { ArrowDownToLine, ArrowUpToLine, CircleDot } from "lucide-react"

export function InfoPanel() {
  return (
    <aside className="learning-strip" aria-labelledby="reading-the-soroban">
      <div className="learning-strip-heading">
        <p>Quick reference</p>
        <h2 id="reading-the-soroban">Only beads touching the bar count</h2>
      </div>
      <div className="learning-rule">
        <ArrowDownToLine aria-hidden="true" />
        <div>
          <strong>Heaven</strong>
          <span>Slide down · worth 5</span>
        </div>
      </div>
      <div className="learning-rule">
        <ArrowUpToLine aria-hidden="true" />
        <div>
          <strong>Earth</strong>
          <span>Slide up · worth 1 each</span>
        </div>
      </div>
      <div className="learning-rule learning-example">
        <CircleDot aria-hidden="true" />
        <div>
          <strong>Example: 7</strong>
          <span>1 heaven + 2 earth = 5 + 2</span>
        </div>
      </div>
    </aside>
  )
}
