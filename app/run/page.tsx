"use client"

import { useState } from "react"
import { AppShell } from "@/components/app-shell"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Play, ArrowRight, Home } from "lucide-react"
import Link from "next/link"

export default function RunPage() {
  const [isRunning, setIsRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [logs, setLogs] = useState<string[]>([])
  const [isComplete, setIsComplete] = useState(false)

  const handleRun = async () => {
    setIsRunning(true)
    setProgress(0)
    setLogs([])
    setIsComplete(false)

    const logMessages = [
      "最適化ジョブを開始しています...",
      "部品データを読み込んでいます...",
      "ストック材を選定しています...",
      "ピース分割を計算中...",
      "ギロチンカットプランを生成中...",
      "歩留まりを最適化中...",
      "結果を保存しています...",
      "最適化が完了しました！",
    ]

    for (let i = 0; i < logMessages.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 600))
      setLogs((prev) => [...prev, logMessages[i]])
      setProgress(((i + 1) / logMessages.length) * 100)
    }

    setIsRunning(false)
    setIsComplete(true)
  }

  return (
    <AppShell>
      <div className="container mx-auto p-6 space-y-6 max-w-4xl">
        <div>
          <h2 className="text-3xl font-bold">最適化の実行</h2>
          <p className="text-muted-foreground mt-2">材料取り最適化を実行します（モックモード）</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>ジョブ情報</CardTitle>
            <CardDescription>現在の実行設定</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">ジョブ名</p>
                <p className="text-lg">テストサンプル</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">対象データ</p>
                <p className="text-lg">選択中の部品ファイル 2 件</p>
              </div>
            </div>

            <details className="border rounded-lg p-4">
              <summary className="cursor-pointer font-medium">詳細設定</summary>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">探索時間上限</span>
                  <span className="font-mono">60 秒</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ビーム幅</span>
                  <span className="font-mono">10</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">破壊率</span>
                  <span className="font-mono">0.3</span>
                </div>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>実行状況</CardTitle>
            <CardDescription>{isComplete ? "完了しました" : isRunning ? "実行中..." : "待機中"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>進行状況</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} />
            </div>

            <div className="border rounded-lg p-4 bg-muted/30 h-64 overflow-y-auto">
              <div className="font-mono text-sm space-y-1">
                {logs.length === 0 && <p className="text-muted-foreground">ログが表示されます...</p>}
                {logs.map((log, index) => (
                  <p key={index} className="text-foreground">
                    {log}
                  </p>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              {!isRunning && !isComplete && (
                <Button onClick={handleRun} className="flex-1">
                  <Play className="mr-2 h-4 w-4" />
                  最適化を実行（モック）
                </Button>
              )}
              {isComplete && (
                <>
                  <Button asChild className="flex-1">
                    <Link href="/results">
                      結果を見る
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/">
                      <Home className="mr-2 h-4 w-4" />
                      ダッシュボードに戻る
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
