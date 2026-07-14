"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid
} from "recharts"
import { 
  Trophy, 
  Clock, 
  Percent, 
  TrendingUp, 
  Trash2, 
  Download, 
  History,
  Info
} from "lucide-react"

export interface SessionLog {
  id: string
  timestamp: number
  mode: string // "Soroban (Represent)" | "Soroban (Addition)" | "Binary"
  correctCount: number
  totalCount: number
  averageTimeMs: number
  bestTimeMs: number
}

export function StatsDashboard() {
  const [history, setHistory] = useState<SessionLog[]>([])
  const [mounted, setMounted] = useState(false)

  // Avoid hydration mismatch by waiting for client-side mounting
  useEffect(() => {
    setMounted(true)
    const stored = localStorage.getItem("soroban-learning-stats-v1")
    if (stored) {
      try {
        setHistory(JSON.parse(stored))
      } catch (e) {
        console.error("Failed to parse local stats history", e)
      }
    }
  }, [])

  const handleClearHistory = () => {
    if (confirm("Are you sure you want to clear all stats and training history?")) {
      localStorage.removeItem("soroban-learning-stats-v1")
      setHistory([])
    }
  }

  const handleExportHistory = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(history, null, 2))
    const downloadAnchor = document.createElement("a")
    downloadAnchor.setAttribute("href", dataStr)
    downloadAnchor.setAttribute("download", `abacus-learning-stats-${Date.now()}.json`)
    document.body.appendChild(downloadAnchor)
    downloadAnchor.click()
    downloadAnchor.remove()
  }

  if (!mounted) {
    return <div className="text-center py-12 text-muted-foreground">Loading statistics...</div>
  }

  if (history.length === 0) {
    return (
      <Card className="w-full max-w-2xl mx-auto mt-6">
        <CardContent className="p-12 text-center space-y-4">
          <History className="w-12 h-12 text-muted-foreground mx-auto opacity-60" />
          <h3 className="text-xl font-bold">No history recorded yet</h3>
          <p className="text-muted-foreground max-w-md mx-auto">
            Complete at least one timed challenge in <strong>Training Mode</strong> and click "End Session" to save your stats and view graphs.
          </p>
        </CardContent>
      </Card>
    )
  }

  // Calculate aggregated metrics
  const totalSolved = history.reduce((sum, session) => sum + session.correctCount, 0)
  const totalAttempts = history.reduce((sum, session) => sum + session.totalCount, 0)
  const overallAccuracy = totalAttempts > 0 ? Math.round((totalSolved / totalAttempts) * 100) : 0

  const averageSolveTime = history.reduce((sum, session) => sum + session.averageTimeMs, 0) / history.length
  const bestSolveTime = Math.min(...history.map(session => session.bestTimeMs))

  // Prepare chart data: format timestamp to readable date/time
  const chartData = history.map((session, idx) => ({
    name: `Session ${idx + 1}`,
    date: new Date(session.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    avgTime: Math.round(session.averageTimeMs / 10) / 100, // in seconds
    bestTime: Math.round(session.bestTimeMs / 10) / 100, // in seconds
    accuracy: Math.round((session.correctCount / session.totalCount) * 100),
    correct: session.correctCount,
    total: session.totalCount
  }))

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const centiseconds = Math.floor((ms % 1000) / 10)
    return `${seconds}.${centiseconds.toString().padStart(2, "0")}s`
  }

  return (
    <div className="space-y-6">
      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-500">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Overall Accuracy</div>
              <div className="text-xl font-bold font-mono">{overallAccuracy}%</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-500/10 rounded-lg text-amber-500">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Total Solved</div>
              <div className="text-xl font-bold font-mono">{totalSolved} / {totalAttempts}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Average Speed</div>
              <div className="text-xl font-bold font-mono">{formatTime(averageSolveTime)}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-purple-500/10 rounded-lg text-purple-500">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Personal Best</div>
              <div className="text-xl font-bold font-mono">{formatTime(bestSolveTime)}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Graphs */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Speed Line Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              Solve Time Trend (Speed)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" stroke="#888888" fontSize={11} tickLine={false} />
                <YAxis stroke="#888888" fontSize={11} tickLine={false} label={{ value: 'Seconds', angle: -90, position: 'insideLeft', offset: 5, style: { fill: '#888888', fontSize: 10 } }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', borderRadius: '8px' }}
                  labelStyle={{ fontWeight: 'bold' }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Line name="Avg Solve Time" type="monotone" dataKey="avgTime" stroke="var(--primary)" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                <Line name="Best Solve Time" type="monotone" dataKey="bestTime" stroke="var(--color-soroban-bead-highlight, #3b82f6)" strokeWidth={1.5} strokeDasharray="4 4" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Accuracy Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Percent className="w-4 h-4 text-muted-foreground" />
              Session Accuracy
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" stroke="#888888" fontSize={11} tickLine={false} />
                <YAxis stroke="#888888" fontSize={11} tickLine={false} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', borderRadius: '8px' }}
                  labelStyle={{ fontWeight: 'bold' }}
                />
                <Legend verticalAlign="top" height={36} iconType="rect" wrapperStyle={{ fontSize: 12 }} />
                <Bar name="Accuracy %" dataKey="accuracy" fill="var(--color-soroban-correct, #10b981)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* History Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <History className="w-4 h-4 text-muted-foreground" />
            History Log
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportHistory} className="gap-1">
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
            <Button variant="outline" size="sm" onClick={handleClearHistory} className="gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Trash2 className="w-3.5 h-3.5" />
              Reset Stats
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm border-collapse text-left">
            <thead>
              <tr className="border-b text-muted-foreground text-xs uppercase">
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Mode</th>
                <th className="py-2 px-3">Solved</th>
                <th className="py-2 px-3">Accuracy</th>
                <th className="py-2 px-3">Avg Speed</th>
                <th className="py-2 px-3">Best Time</th>
              </tr>
            </thead>
            <tbody>
              {history.map((session) => {
                const date = new Date(session.timestamp).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit"
                })
                const accuracy = Math.round((session.correctCount / session.totalCount) * 100)
                return (
                  <tr key={session.id} className="border-b hover:bg-muted/30 transition-colors">
                    <td className="py-2 px-3 font-medium">{date}</td>
                    <td className="py-2 px-3">
                      <span className="inline-block px-2 py-0.5 rounded-full text-xs bg-muted border text-muted-foreground">
                        {session.mode}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono">{session.correctCount} / {session.totalCount}</td>
                    <td className="py-2 px-3 font-mono font-bold text-emerald-500">{accuracy}%</td>
                    <td className="py-2 px-3 font-mono">{formatTime(session.averageTimeMs)}</td>
                    <td className="py-2 px-3 font-mono">{formatTime(session.bestTimeMs)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
