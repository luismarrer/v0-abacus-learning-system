"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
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
  History
} from "lucide-react"
import {
  clearSessionHistory,
  readSessionHistory,
  type SessionLog,
} from "@/lib/session-history"

export function StatsDashboard() {
  const [history, setHistory] = useState<SessionLog[]>([])
  const [mounted, setMounted] = useState(false)

  // Avoid hydration mismatch by waiting for client-side mounting
  useEffect(() => {
    setMounted(true)
    setHistory(readSessionHistory())
  }, [])

  const handleClearHistory = () => {
    if (clearSessionHistory()) setHistory([])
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
          <h2 className="text-xl font-bold">No history recorded yet</h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            Complete at least one timed challenge in <strong>Training Mode</strong> and choose End to save your stats and view graphs.
          </p>
        </CardContent>
      </Card>
    )
  }

  // Calculate aggregated metrics
  const totalSolved = history.reduce((sum, session) => sum + session.correctCount, 0)
  const totalAttempts = history.reduce((sum, session) => sum + session.totalCount, 0)
  const overallAccuracy = totalAttempts > 0 ? Math.round((totalSolved / totalAttempts) * 100) : 0

  const timedAnswers = history.reduce((sum, session) => sum + session.correctCount, 0)
  const averageSolveTime = timedAnswers > 0
    ? history.reduce((sum, session) => sum + session.averageTimeMs * session.correctCount, 0) / timedAnswers
    : 0
  const validBestTimes = history
    .filter((session) => session.correctCount > 0 && session.bestTimeMs > 0)
    .map((session) => session.bestTimeMs)
  const bestSolveTime = validBestTimes.length > 0 ? Math.min(...validBestTimes) : 0

  // Prepare chart data: format timestamp to readable date/time
  const chartData = [...history].reverse().map((session, idx) => ({
    name: `Session ${idx + 1}`,
    date: new Date(session.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    avgTime: session.correctCount > 0 ? Math.round(session.averageTimeMs / 10) / 100 : null,
    bestTime: session.correctCount > 0 && session.bestTimeMs > 0
      ? Math.round(session.bestTimeMs / 10) / 100
      : null,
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
    <div className="min-w-0 space-y-6">
      {/* Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex min-w-0 items-center gap-3 p-4">
            <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-500">
              <Percent className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="break-words text-xs text-muted-foreground">Overall Accuracy</div>
              <div className="text-xl font-bold font-mono">{overallAccuracy}%</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex min-w-0 items-center gap-3 p-4">
            <div className="p-2 bg-amber-500/10 rounded-lg text-amber-500">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="break-words text-xs text-muted-foreground">Total Solved</div>
              <div className="text-xl font-bold font-mono">{totalSolved} / {totalAttempts}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex min-w-0 items-center gap-3 p-4">
            <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="break-words text-xs text-muted-foreground">Average Speed</div>
              <div className="text-xl font-bold font-mono">{timedAnswers > 0 ? formatTime(averageSolveTime) : "—"}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex min-w-0 items-center gap-3 p-4">
            <div className="p-2 bg-purple-500/10 rounded-lg text-purple-500">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="break-words text-xs text-muted-foreground">Personal Best</div>
              <div className="text-xl font-bold font-mono">{validBestTimes.length > 0 ? formatTime(bestSolveTime) : "—"}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Graphs */}
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        {/* Speed Line Chart */}
        <Card role="region" aria-labelledby="solve-time-heading">
          <CardHeader className="pb-2">
            <h2 id="solve-time-heading" className="flex items-center gap-2 text-lg font-bold leading-none">
              <Clock className="w-4 h-4 text-muted-foreground" />
              Solve Time Trend (Speed)
            </h2>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                desc="Average and best solve time in seconds for each saved practice session."
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                title="Solve time trend chart"
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} label={{ value: "Seconds", angle: -90, position: "insideLeft", offset: 5, style: { fill: "var(--muted-foreground)", fontSize: 10 } }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: "var(--card)", borderColor: "var(--border)", borderRadius: "8px" }}
                  labelStyle={{ fontWeight: "bold" }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Line name="Avg Solve Time" type="monotone" dataKey="avgTime" stroke="var(--primary)" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                <Line name="Best Solve Time" type="monotone" dataKey="bestTime" stroke="var(--chart-best-time)" strokeWidth={1.5} strokeDasharray="4 4" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Accuracy Bar Chart */}
        <Card role="region" aria-labelledby="accuracy-heading">
          <CardHeader className="pb-2">
            <h2 id="accuracy-heading" className="flex items-center gap-2 text-lg font-bold leading-none">
              <Percent className="w-4 h-4 text-muted-foreground" />
              Session Accuracy
            </h2>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                desc="Accuracy percentage for each saved practice session."
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                title="Session accuracy chart"
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--card)", borderColor: "var(--border)", borderRadius: "8px" }}
                  labelStyle={{ fontWeight: "bold" }}
                />
                <Legend verticalAlign="top" height={36} iconType="rect" wrapperStyle={{ fontSize: 12 }} />
                <Bar name="Accuracy %" dataKey="accuracy" fill="var(--color-soroban-correct, #10b981)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* History Table */}
      <Card role="region" aria-labelledby="history-heading">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-2">
          <h2 id="history-heading" className="flex items-center gap-2 text-lg font-bold leading-none">
            <History className="w-4 h-4 text-muted-foreground" />
            History Log
          </h2>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" onClick={handleExportHistory} className="min-h-11 gap-1">
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="min-h-11 gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 className="w-3.5 h-3.5" />
                  Reset Stats
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all practice history?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently removes every saved session, accuracy score, and time record from this device.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="min-h-11">Keep history</AlertDialogCancel>
                  <AlertDialogAction
                    className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={handleClearHistory}
                  >
                    Clear history
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardHeader>
        <CardContent
          aria-label="Scrollable saved practice session history"
          className="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2"
          role="region"
          tabIndex={0}
        >
          <table className="w-full text-sm border-collapse text-left">
            <caption className="sr-only">Saved practice session history</caption>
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
                    <td className="py-2 px-3 font-mono font-bold text-[var(--soroban-correct)]">{accuracy}%</td>
                    <td className="py-2 px-3 font-mono">{session.correctCount > 0 ? formatTime(session.averageTimeMs) : "—"}</td>
                    <td className="py-2 px-3 font-mono">{session.correctCount > 0 && session.bestTimeMs > 0 ? formatTime(session.bestTimeMs) : "—"}</td>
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
