"use client"

import type React from "react"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Upload, FileText, Play } from "lucide-react"
import type { ComponentData } from "@/lib/types"

export default function InputPage() {
  const router = useRouter()
  const [components, setComponents] = useState<ComponentData[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isRunning, setIsRunning] = useState(false)

  const parseComponentFile = useCallback(async (file: File): Promise<ComponentData | null> => {
    try {
      const text = await file.text()
      const lines = text.split("\n")

      if (lines.length < 2) return null

      const dataLine = lines[1].trim()
      const fields = dataLine.split(",")

      if (fields.length < 4) return null

      const partId = fields[0]
      const length = Number.parseInt(fields[1])
      const width = Number.parseInt(fields[2])
      const height = Number.parseInt(fields[3])

      const pathParts = file.webkitRelativePath || file.name
      const folder = pathParts.split("/")[0] || "unknown"

      return {
        folder,
        partId,
        length,
        width,
        height,
        volume: length * width * height,
        filePath: file.name,
      }
    } catch (error) {
      console.error("Error parsing file:", error)
      return null
    }
  }, [])

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files
      if (!files) return

      const parsedComponents: ComponentData[] = []

      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        if (file.name.endsWith("_ntrl.txt")) {
          const component = await parseComponentFile(file)
          if (component) {
            parsedComponents.push(component)
          }
        }
      }

      setComponents(parsedComponents)
    },
    [parseComponentFile],
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)

      const files = Array.from(e.dataTransfer.files)
      const parsedComponents: ComponentData[] = []

      for (const file of files) {
        if (file.name.endsWith("_ntrl.txt")) {
          const component = await parseComponentFile(file)
          if (component) {
            parsedComponents.push(component)
          }
        }
      }

      setComponents(parsedComponents)
    },
    [parseComponentFile],
  )

  const handleRunOptimization = useCallback(() => {
    setIsRunning(true)
    // Simulate processing delay
    setTimeout(() => {
      setIsRunning(false)
      router.push("/results")
    }, 1500)
  }, [router])

  return (
    <AppShell>
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-muted-foreground mt-2">部品データ（*_ntrl.txt）を複数選択してください</p>
          </div>
          {components.length > 0 && (
            <Button onClick={handleRunOptimization} disabled={isRunning} size="lg" className="gap-2">
              <Play className="h-5 w-5" />
              {isRunning ? "実行中..." : "最適化を実行"}
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>ファイルアップロード</CardTitle>
            <CardDescription>ドラッグ＆ドロップまたはクリックしてファイルを選択</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-muted-foreground/50"
              }`}
            >
              <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <Label htmlFor="file-upload" className="cursor-pointer">
                <span className="text-sm font-medium">ファイルを選択</span>
                <span className="text-sm text-muted-foreground"> または ドラッグ＆ドロップ</span>
              </Label>
              <Input
                id="file-upload"
                type="file"
                multiple
                // @ts-expect-error - webkitdirectory is not in the type definitions
                webkitdirectory=""
                onChange={handleFileChange}
                className="hidden"
              />
              <p className="text-xs text-muted-foreground mt-2">*_ntrl.txt ファイルのみ対応</p>
            </div>
          </CardContent>
        </Card>

        {components.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>部品一覧</CardTitle>
              <CardDescription>{components.length} 件の部品が読み込まれました</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>フォルダ名</TableHead>
                    <TableHead>部品ID</TableHead>
                    <TableHead className="text-right">長さ (mm)</TableHead>
                    <TableHead className="text-right">幅 (mm)</TableHead>
                    <TableHead className="text-right">高さ (mm)</TableHead>
                    <TableHead className="text-right">体積 (mm³)</TableHead>
                    <TableHead>ファイルパス</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {components.map((component, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{component.folder}</TableCell>
                      <TableCell>{component.partId}</TableCell>
                      <TableCell className="text-right">{component.length.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{component.width.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{component.height.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{component.volume.toLocaleString()}</TableCell>
                      <TableCell className="flex items-center gap-2 min-w-0 whitespace-normal">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground min-w-0 break-all">{component.filePath}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  )
}
